"""キュービ。紺の姫髪と葉飾り、毛先の白い九尾、笑う提灯。"""
from copy import copy

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

import human as H
from sculpt import Part, smoothstep as ss

NAME = 'fox'
MOTION = 'kitsune'
CRISP = True
EXTRA = {'bound': 1.75, 'glow': .69, 'dim': .54}
SHADE = (.73, .68, .75)
PALETTE = {
    'skin': (255, 249, 244), 'earin': (255, 248, 236), 'white': (252, 254, 255),
    'blue': (149, 184, 223), 'hair': (35, 46, 74), 'hairin': (65, 101, 153),
    'purple': (81, 48, 143), 'brown': (91, 60, 48), 'orange': (255, 153, 68),
    'cream': (255, 248, 233), 'leaf': (35, 134, 64), 'lamp': (255, 181, 41),
    'lampd': (225, 76, 12), 'black': (42, 26, 33)
}
COL, mix = H.mixer(PALETTE)
TEXEL = {
    'head': 3.7, 'hair': .83, 'bangs': 1.38, 'ears': 1.66, 'leaf': 2.15,
    'dress': 1.32, 'hem': .95, 'legs': .75, 'geta': .76, 'lamp': 1.72,
    'cord': 1.05, 'arm': .95, 'collar': 1.48,
    **{f'tail{i}': .64 for i in range(9)}
}

# 腰を少し上げ、襟と顔の間隔をとる。手は左右から前へ重ねる。
BONES = {
    'hips': (None, (0, .02, .884), (0, .02, 1.01)),
    'spine': ('hips', (0, .02, 1.01), (0, .02, 1.18)),
    'chest': ('spine', (0, .02, 1.18), (0, .02, 1.38)),
    'neck': ('chest', (0, .018, 1.405), (0, 0, 1.50)),
    'head': ('neck', (0, 0, 1.50), (0, -.01, 1.79)),
    'thighL': ('hips', (.065, .02, .881), (.072, -.022, .546)),
    'shinL': ('thighL', (.072, -.022, .546), (.070, .019, .184)),
    'footL': ('shinL', (.070, .019, .184), (.070, -.10, .137)),
    'clavL': ('chest', (.046, .02, 1.393), (.143, .018, 1.387)),
    'armL': ('clavL', (.143, .018, 1.387), (.173, -.069, 1.244)),
    'foreL': ('armL', (.173, -.069, 1.244), (.042, -.142, 1.098)),
    'handL': ('foreL', (.042, -.142, 1.098), (-.04, -.166, 1.028)),
    'hair1': ('head', (0, .153, 1.56), (0, .211, 1.305)),
    'hair2': ('hair1', (0, .211, 1.305), (0, .218, 1.03)),
    'ear1L': ('head', (.111, .016, 1.792), (.106, .022, 1.94)),
    'ear2L': ('ear1L', (.106, .022, 1.94), (.084, .037, 2.105)),
    'cape1': ('hips', (0, .121, .973), (0, .48, .99)),
    'cape2': ('cape1', (0, .48, .99), (0, .86, 1.12)),
    'crest1': ('chest', (0, .02, 1.296), (.11, -.10, 1.60)),
    'skirtL': ('hips', (.083, .014, .89), (.247, .035, .427))
}
BONE_R = {**H.BONE_R, 'cape1': .36, 'cape2': .34, 'skirt': .16,
          'arm': .072, 'fore': .067, 'hand': .065, 'thigh': .091, 'shin': .073, 'foot': .086}


def rgb(c):
    return np.asarray(c) / 255.


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Loft(Part):
    """楕円の断面をつなぐ。細かい面から法線を焼き、部位ごとに指定した面数へ減らす。"""

    def __init__(self, name, mat, tris, bones, only=False):
        super().__init__(name, voxel=.00025, tris=tris, only=only)
        self.bones = bones.split()
        self.mat = mat
        self.grids = []

    def grid(self, grid, half=False, flip=False, pole=None, seal=False):
        m, n, _ = grid.shape
        k = np.arange(m * n).reshape(m, n)
        if not half:
            k = np.c_[k, k[:, :1]]
        a, b, c, d = (q.ravel() for q in (k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]))
        t = np.vstack((np.c_[a, b, c], np.c_[a, c, d]))
        v = grid.reshape(-1, 3)
        if pole is not None:
            # 穂先のように小さな輪を重ねず、頭頂は一つの頂点で閉じる。
            t = np.vstack((t, np.c_[k[0, 1:], k[0, :-1], np.full(k.shape[1] - 1, len(v))]))
            v = np.vstack((v, pole))
        if seal:
            # 頬・身頃などの左右をつなぐ面を除き、先端の断面も閉じる。
            ends = grid[[0, -1]].mean(axis=1)
            ends_i = np.full(n, len(v))
            start = np.c_[k[0, 1:], k[0, :-1], ends_i]
            end = np.c_[k[-1, :-1], k[-1, 1:], ends_i + 1]
            t = np.vstack((t, start, end))
            v = np.vstack((v, ends))
        self.grids.append((v, t[:, ::-1] if flip else t))
        return self

    def pair(self):
        """対の脚は中央で近接する。左右を別部品にして逆の脚の骨の影響を切る。"""
        self.tris //= 2
        self.only = True
        other = copy(self)
        other.only = 'R'
        return self, other

    def mesh(self, half=False):
        v, t = [], []
        start = 0
        for g, f in self.grids:
            v.append(g)
            t.append(f + start)
            start += len(g)
        return np.vstack(v), np.vstack(t)

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index(self.mat)] = 1.
        return w

    def tube(self, rows, guide=(0, -1, 0), steps=5, sides=32, half=False, upright=False, shape=None):
        """断面中心・半幅・厚み。毛束は芯の接線に沿わせ、胴や靴は輪切りにする。"""
        t = np.linspace(0, 1, steps * (len(rows) - 1) + 1)
        path = PchipInterpolator(np.linspace(0, 1, len(rows)), rows)
        knots = path(t)
        p = knots[:, :3]
        if upright:
            side, front = np.array([[1, 0, 0]]), np.array([[0, -1, 0]])
        else:
            d = unit(np.gradient(p, axis=0))
            side = unit(np.cross(guide, d))
            front = np.cross(d, side)
        a = np.linspace(-np.pi / 2, np.pi / 2 if half else np.pi * 1.5, sides, endpoint=half)
        u = np.cos(a)[None, :] * knots[:, 3:4]
        v = np.sin(a)[None, :] * knots[:, -1:]
        g = p[:, None, :] + u[..., None] * side[:, None, :] + v[..., None] * front[:, None, :]
        if shape:
            g = shape(g, t[:, None], a[None, :])
        if half:
            g[:, [0, -1], 0] = 0.
        return self.grid(g, half, seal=not half and self.name != 'bangs')


# 九尾。上二段は奥行きをずらし、下段は大きく弧を描いて垂らす。
# 真ん中の一本は腰から後ろへ伸びてから丸く折り返す。
TAILS = (
    [(0, .115, .954, .065), (-.018, .32, 1.018, .109), (-.06, .597, 1.057, .141),
     (-.098, .814, 1.071, .195), (-.122, .994, 1.036, .21), (-.11, 1.126, .925, .18),
     (-.08, 1.158, .798, .107), (-.095, 1.125, .664, .002)],
    [(.04, .148, .969, .065), (.108, .39, 1.135, .114), (.205, .619, 1.413, .164),
     (.263, .802, 1.594, .15), (.329, .951, 1.692, .105), (.486, 1.056, 1.742, .002)],
    [(.074, .144, .969, .066), (.136, .26, 1.136, .122), (.274, .35, 1.325, .168),
     (.409, .427, 1.414, .161), (.534, .51, 1.473, .105), (.647, .566, 1.535, .002)],
    [(.084, .141, .967, .065), (.22, .244, 1.059, .141), (.409, .374, 1.07, .168),
     (.593, .527, 1.086, .143), (.724, .652, 1.148, .084), (.828, .738, 1.226, .002)],
    [(.073, .156, .95, .069), (.216, .294, .924, .137), (.393, .452, .797, .184),
     (.504, .61, .636, .169), (.56, .769, .467, .117), (.642, .899, .307, .002)],
    # 奥で斜めに垂れる一本。後ろから見た中央の白い房に重なる。
    [(.026, .14, .974, .064), (.054, .362, .989, .106), (.061, .637, .957, .122),
     (.155, .89, .842, .16), (.293, 1.013, .703, .11), (.45, 1.058, .601, .002)],
    [(-.068, .145, .97, .055), (-.14, .31, 1.101, .113), (-.254, .497, 1.305, .154),
     (-.346, .614, 1.47, .168), (-.462, .735, 1.56, .106), (-.577, .844, 1.615, .002)],
    [(-.086, .14, .968, .068), (-.19, .24, 1.054, .129), (-.371, .326, 1.063, .172),
     (-.497, .478, 1.091, .145), (-.625, .662, 1.174, .093), (-.725, .841, 1.331, .002)],
    [(-.07, .156, .95, .068), (-.182, .283, .911, .131), (-.326, .438, .79, .173),
     (-.405, .59, .642, .167), (-.436, .77, .487, .116), (-.498, .916, .297, .002)]
)
# 一番下は腰に沿わせ、上・中段は二段の揺れを生かす。
TAIL_RIG = ('cape1 cape2', 'cape1', 'cape1 cape2', 'cape1', 'hips',
            'hips cape1', 'cape1 cape2', 'cape1', 'hips')


def tail_frame(i):
    rows = TAILS[i]
    s = PchipInterpolator(np.linspace(0, 1, len(rows)), rows)
    t = np.linspace(0, 1, 401)
    path = s(t)
    d = unit(np.gradient(path[:, :3], axis=0))
    guide = (0, -.28, -1) if i == 0 else (0, -1, 0)
    side = unit(np.cross(guide, d))
    return path, guide, side, np.cross(d, side)


def tails():
    out = []
    for i, rows in enumerate(TAILS):
        p, guide, side, front = tail_frame(i)
        tris = (278, 248, 258, 256, 282, 241, 258, 256, 282)[i]
        part = Loft(f'tail{i}', 'cream', tris, TAIL_RIG[i], only=True)

        # 毛先の左右を別々の位置で割り、丸みを残して筆先のように絞る。
        def tuft(g, t, a):
            amount = ss(.53, .83, t) * ss(.99, .9, t)
            ridges = np.cos(3 * a + 1.1 * i - 1.3 * t) + .4 * np.cos(5 * a + .5)
            center = g.mean(axis=1, keepdims=True)
            return g + (g - center) * (.118 * ridges * amount)[..., None]

        part.tube(rows, guide, steps=8, sides=40, shape=tuft)
        for j, (angle, start) in enumerate(((.24, .59), (2.91, .525))):
            a = angle + .48 * np.sin(i * 4 + j)
            off = np.cos(a) * side + np.sin(a) * front
            lock = []
            for u, k, r in ((start, .48, .40), (start + .11, .75, .35),
                            (start + .195, 1.03, .23), (start + .275, 1.64, .013)):
                ix = int(u * 400)
                lock.append((*tuple(p[ix, :3] + off[ix] * p[ix, 3] * k), p[ix, 3] * r))
            part.tube(lock, guide, steps=3, sides=16)
        out.append(part)
    return out


def paint_tail(i, P, N, noise):
    path, _, side, front = tail_frame(i)
    _, ix = cKDTree(path[:, :3]).query(P)
    offset = P - path[ix, :3]
    u = np.sum(offset * side[ix], axis=1)
    v = np.sum(offset * front[ix], axis=1)
    t = ix / 400
    a = np.arctan2(v, u) + .37 * t + .61 * i
    # 頭側から穂先へ流れる毛並み。白と橙の境界に長短のある毛を描く。
    strand = np.c_[np.sin(a), np.cos(a), t]
    wide = noise(strand * [4, 4, 2])
    fine = noise(strand * [14, 14, 4] + 1.)
    tooth = H.zig(a * 5 / np.pi + .22 * wide)
    d = t + (wide - .5) * .148 + (fine - .5) * .064 + .096 * (tooth - .5)
    light = N[:, 2] + .25 * np.sin(4 * a) + .29 * (fine - .5)
    cream = mix(rgb((205, 185, 161)), COL['cream'], ss(-.8, .12, light))
    cream = mix(cream, rgb((255, 254, 249)), .84 * ss(-.26, .15, light + .3 * wide))
    warm = mix(rgb((209, 126, 71)), rgb((255, 152, 65)), ss(-.84, .14, light))
    warm = mix(warm, rgb((255, 181, 92)), .82 * ss(.56, .72, wide * .66 + fine * .34))
    if i in (2, 6):
        warm = mix(warm, rgb((193, 151, 128)), .86 * ss(.44, -.23, N[:, 1]))
    line = (.453, .585, .552, .592, .384, .58, .568, .589, .394)[i] + .035 * np.sin(a * 3 + .62)
    if i in (4, 8):
        line += .147 * ss(-.13, .42, N[:, 1])
    C = mix(warm, cream, ss(line - .009, line + .009, d))
    C = mix(C, rgb((255, 235, 178)), .36 * ss(.038, .004, abs(d - line)) * ss(.32, .57, wide))
    # 穂の裏に残る薄い影と、毛流れに沿ってかすれる細い色。
    shade = ss(.1, -.52, light - .18 + .49 * (wide - .5))
    C = mix(C, rgb((171, 149, 126)), .31 * shade * ss(line, line + .1, t))
    return C * (.87 + .21 * fine + .05 * wide)[:, None]


def head():
    h = Loft('head', 'skin', 432, 'head')

    def face(g, t, a):
        x, y, z = np.moveaxis(g, 2, 0)
        y -= .014 * np.exp(-((z - 1.594) / .018) ** 2 - (x / .014) ** 2) * (y < 0)
        # 頬の丸みを残しながら、目尻で急に奥へ引っ込まないようにする。
        y -= .023 * ss(0, .128, x) * ss(0, -.091, y) * ss(1.49, 1.57, z)
        return g

    h.tube([(0, .0, 1.824, .079, .084), (0, .0, 1.793, .124, .122),
            (0, .006, 1.704, .164, .179), (0, .0, 1.643, .161, .178),
            (0, -.014, 1.587, .141, .158), (0, -.036, 1.545, .107, .124),
            (0, -.066, 1.516, .066, .079), (0, -.098, 1.503, .032, .038),
            (0, -.106, 1.499, .006, .006)],
           steps=19, sides=166, upright=True, half=True, shape=face)
    return h


def hair():
    # 丸い頭頂から後ろ髪まで面を続け、下端を折り返して青い裏を見せる。
    r = Loft('hair', 'hair', 706, 'head hair1 hair2', only=True)
    a = np.linspace(0, np.pi, 90)[None, :]
    s = np.linspace(.032, 1, 25)[:, None]
    ang = (1.34 + .24 * ss(.47, .78, a)) * s
    x, y = .198 * np.sin(ang) * np.sin(a), .013 - .202 * np.sin(ang) * np.cos(a)
    z = 1.685 + .212 * np.cos(ang)
    dome = np.stack([x, y, z], -1)
    # 頭頂と後頭部の中央は同じ頂点を共有し、揺れたときも割れないようにする。
    mirror = [-1, 1, 1]
    r.grid(np.concatenate((dome, dome[:, -2:0:-1] * mirror), axis=1), flip=True, pole=(0, .013, 1.897))
    a = np.linspace(.748, np.pi, 88)[None, :]
    t = np.linspace(0, 1, 40)[:, None]
    curl = ss(.30, 1., t)
    b = a + .75 * ss(.68, 2.9, a) * curl * (np.pi - a)
    b += .51 * curl * ss(1.71, .7, a)
    fringe = (.055 * H.zig(a * 3.77) - .026 * np.sin(4 * a + .2))
    z = 1.708 - t * (.72 - .119 * ss(1.32, .75, a) - fringe * t**3)
    outward = .006 * np.sin(a * 22 - t * 1.7) * ss(0., .25, t)
    rx = .196 + .035 * t + curl * .09 + outward
    ry = .201 + t * .043 + outward
    X = rx * np.sin(b)
    Y = .013 - ry * np.cos(b)
    g = np.stack((X, Y, z), axis=-1)
    inner = g.copy()
    inner[..., 0] -= .031 * (1 - t**5) * np.sin(b)
    inner[..., 1] += .031 * (1 - t**5) * np.cos(b)
    inner[..., 2] += .009 * (1 - t**6)
    curtain = np.concatenate((g, inner[-2::-1]))
    r.grid(np.concatenate((curtain, curtain[:, -2::-1] * mirror), axis=1), half=True, flip=True)

    b = Loft('bangs', 'hair', 518, 'head')
    # 前髪は丸く面をそろえ、束の間に額が少し見えるようにする。
    for i, (x, w, low, end) in enumerate(((.0, .032, 1.688, .0), (.054, .028, 1.69, .052),
                                         (.092, .026, 1.697, .086), (.131, .028, 1.68, .133))):
        def bang(t, x0, radius):
            q = np.radians(t)
            return (x0, .006 - np.sqrt(max(.205**2 - x0**2, .002)) * np.sin(q),
                    1.684 + .215 * np.cos(q), radius, .016)

        yy = .004 - np.sqrt(.205**2 - end**2)
        rows = [bang(26, x * .4, w * .6), bang(49, x * .79, w),
                bang(68, x, w), (x, yy, low + .031, w * .89, .017),
                (end, yy - .001, low + .006, w * .64, .011),
                (end, yy + .001, low, w * .4, .003)]
        b.tube(rows, guide=(x * 4, -1, .56), half=i == 0, sides=27, steps=5)

    l = Loft('locks', 'hair', 612, 'head hair1 hair2')
    for rows in (
        [(.109, -.072, 1.83, .023), (.147, -.106, 1.743, .036),
         (.151, -.133, 1.632, .029), (.151, -.137, 1.508, .025),
         (.154, -.124, 1.379, .023), (.17, -.112, 1.30, .013), (.16, -.125, 1.235, .001)],
        [(.143, -.036, 1.814, .027), (.179, -.067, 1.71, .034),
         (.181, -.087, 1.512, .034), (.204, -.097, 1.375, .031),
         (.263, -.121, 1.263, .023), (.335, -.149, 1.159, .016),
         (.349, -.15, 1.114, .012), (.338, -.15, 1.08, .001)],
        [(.182, .012, 1.71, .018), (.191, .004, 1.512, .028), (.217, -.002, 1.39, .024),
         (.293, -.03, 1.259, .018), (.384, -.075, 1.197, .012), (.454, -.093, 1.184, .001)],
        [(.142, -.028, 1.8, .012), (.186, -.01, 1.704, .014),
         (.211, -.011, 1.625, .007), (.228, -.025, 1.586, .001)]
    ):
        l.tube([(*v, v[-1] * .72) for v in rows], guide=(.33, -1, .08), sides=24)
    return r, b, l


def ears():
    e = Loft('ears', 'orange', 388, 'ear1 ear2')

    def ear_cup(g, t, a):
        g[..., 1] += .036 * ss(.49, 1., np.sin(a)) * np.sin(t * np.pi)
        return g

    e.tube([(.108, .01, 1.748, .036, .024), (.113, .006, 1.816, .071, .049),
            (.108, .012, 1.925, .057, .042), (.097, .021, 2.032, .035, .032),
            (.084, .025, 2.105, .014, .016), (.081, .026, 2.12, .001, .001)],
           upright=True, sides=39, steps=7, shape=ear_cup)
    # 上へ積む断面だけ巻き順を反転。
    g, f = e.grids[0]
    e.grids[0] = (g, f[:, ::-1])
    fluff = Loft('fluff', 'earin', 146, 'ear1')
    for j in range(2):
        fluff.tube([(.125, -.031, 1.838, .02, .02), (.143, -.06, 1.812, .028, .022),
                    (.169, -.076, 1.791 - j * .024, .019, .016),
                    (.208 - j * .011, -.081, 1.795 - j * .059, .001, .001)], sides=19)
    q = Loft('leaf', 'leaf', 88, 'head', only=True)
    q.tube([(-.046, -.143, 1.817, .004, .005), (-.025, -.144, 1.848, .028, .016),
            (.003, -.127, 1.874, .035, .017), (.025, -.111, 1.902, .025, .012),
            (.035, -.09, 1.934, .001, .001)], guide=(.24, -1, .9), sides=22)
    return e, fluff, q


def clothes():
    top = Loft('dress', 'white', 392, 'hips spine chest neck clav')
    top.tube([(0, -.002, 1.538, .048, .049), (0, -.002, 1.47, .047, .049),
              (0, .004, 1.446, .077, .063), (0, .009, 1.415, .147, .084),
              (0, .013, 1.387, .164, .098), (0, .014, 1.345, .131, .109),
              (0, .011, 1.264, .128, .11), (0, .01, 1.226, .137, .114),
              (0, .01, 1.158, .127, .107), (0, .012, 1.038, .153, .132),
              (0, .012, .957, .171, .154), (0, .012, .929, .175, .152),
              (0, .013, .902, .159, .133)], half=True, upright=True, steps=6, sides=48)
    collar = Loft('collar', 'blue', 146, 'neck chest')
    collar.tube([(.014, .059, 1.429, .012, .01), (.064, .016, 1.465, .026, .013),
                 (.057, -.03, 1.466, .033, .016), (.042, -.067, 1.435, .041, .017),
                 (.025, -.084, 1.416, .031, .012), (.009, -.104, 1.394, .007, .004)],
                guide=(.3, -1, .75), sides=24)

    # 前を割った外衣。下に向かって裾を扇状に開き、裏まで一続きで作る。
    hem = Loft('hem', 'white', 702, 'hips spine skirt thigh')
    a = np.linspace(0, np.pi, 101)[None, :]
    t = np.linspace(0, 1, 39)[:, None]
    # 踏み込んだ膝が抜けるよう、前の縁だけを腰から左右の脇へ逃がす。
    angle = a + (np.pi - a) / np.pi * (1.192 * ss(.04, .965, t) + .015 * np.sin(7 * t))
    wave = .55 * np.sin(a * 10 + .5) + .32 * np.sin(a * 16 + t * 3.3)
    length = .579 - .066 * ss(1.13, .0, a) + .083 * (H.zig(2.22 * a + .16) - .5)
    z = .991 - length * t + .009 * t**6 * np.sin(8 * a)
    x = (.163 + .172 * t + t**2 * (.018 * wave + .031)) * np.sin(angle)
    y = .012 + .022 * t - (.144 + .098 * t + .018 * wave * t) * np.cos(angle)
    front = np.stack([x, y, z], -1)
    inner = np.stack([x - .018 * np.sin(angle), y + .018 * np.cos(angle), z + .002], -1)
    hem.grid(np.concatenate((front, inner[::-1])), half=True, flip=True)
    return top, collar, hem


def limbs():
    legs = Loft('legs', 'brown', 504, 'thigh shin foot hips')
    legs.tube([(.062, .018, .978, .056, .065), (.073, .012, .899, .073, .099),
               (.075, -.005, .776, .074, .086), (.073, -.019, .623, .063, .072),
               (.073, -.022, .548, .059, .065), (.071, -.003, .454, .066, .074),
               (.07, .022, .275, .056, .062), (.07, .019, .206, .048, .047),
               (.07, .009, .176, .049, .053), (.07, -.027, .153, .059, .111),
               (.07, -.026, .125, .057, .113), (.07, -.035, .11, .044, .095), (.07, -.035, .106, .001, .002)],
              upright=True, steps=5, sides=34)

    g = Loft('geta', 'purple', 348, 'foot')
    g.tube([(.07, -.028, .135, .002, .004), (.07, -.028, .135, .048, .103), (.07, -.029, .122, .066, .126),
            (.07, -.028, .084, .066, .125), (.07, -.026, .072, .056, .109),
            (.07, -.022, .068, .052, .066), (.07, -.022, .012, .052, .063),
            (.07, -.022, .001, .047, .059), (.07, -.022, 0, .001, .001)],
           upright=True, steps=4, sides=32)

    # 白い袖から茶色い前脚へ。一方の手を手前へ出して手首に段差をつける。
    arms = []
    for sign, only in ((1, True), (-1, 'R')):
        a = Loft('arm', 'brown', 296, 'clav arm fore hand', only=only)
        a.tube([(.098, .018, 1.402, .035), (.14, .014, 1.382, .048),
                (.164, -.016, 1.312, .041), (.175, -.065, 1.254, .05),
                (.164, -.09, 1.222, .052), (.119, -.122 + sign * .017, 1.181, .049),
                (.054, -.16 + sign * .037, 1.126, .045),
                (-.012, -.178 + sign * .05, 1.08, .048),
                (-.053, -.191 + sign * .052, 1.05, .037),
                (-.075, -.197 + sign * .053, 1.033, .027),
                (-.087, -.197 + sign * .053, 1.02, .006)], guide=(1, -.4, 0), sides=27)
        a.tube([(.036, -.16 + sign * .045, 1.11, .024),
                (-.011, -.208 + sign * .049, 1.108, .02),
                (-.057, -.216 + sign * .052, 1.087, .01)], guide=(0, 0, 1), sides=16)
        arms.append(a)
    return *legs.pair(), *g.pair(), *arms


LAMP = np.array([.635, -.228, 1.349])


def lantern():
    m = Loft('lamp', 'lamp', 384, 'crest1', only='R')
    shell = [(.232, .002), (.229, .045), (.211, .042), (.204, .042), (.197, .095),
             (.147, .081), (.139, .068), (.115, .105), (.052, .144), (0, .152),
             (-.051, .144), (-.112, .11), (-.137, .069), (-.148, .078),
             (-.166, .067), (-.172, .002)]
    m.tube([(*(LAMP + [0, 0, z]), r) for z, r in shell], sides=42, steps=5, upright=True)
    c = Loft('cord', 'purple', 300, 'crest1', only='R')
    c.tube([(*(LAMP + [x, y, z]), w, d) for x, y, z, w, d in (
        (.0, 0, .221, .014, .013), (-.019, .0, .262, .016, .014),
        (-.085, -.005, .278, .024, .018), (-.148, -.006, .231, .031, .022),
        (-.22, .01, .118, .043, .027), (-.249, .022, -.027, .053, .03),
        (-.244, .009, -.118, .061, .035), (-.246, .009, -.143, .049, .018), (-.246, .009, -.151, .002, .002))],
        sides=26, steps=5)
    for s in (-1, 1):
        c.tube([(*(LAMP + [s * .07, .0, -.154]), .007),
                (*(LAMP + [s * .005, .0, -.227]), .006)], sides=10)
    c.tube([(*(LAMP + [x, .0, z]), r) for x, z, r in (
        (0, -.217, .008), (.003, -.253, .023), (.011, -.297, .044),
        (.018, -.342, .028), (.007, -.37, .002))], sides=20)
    return m, c


def parts():
    return [head(), *hair(), *ears(), *clothes(), *limbs(), *tails(), *lantern()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def paint_face(P, C, noise):
    x, y, z = P.T
    front = ss(-.066, -.097, y)
    # 朱の刷毛目と目尻の細い差し色
    brush = noise(np.c_[x * 19, z * 192 + x * 72, x * 87])
    cheek = np.hypot((x - .111) / .027, (z - 1.591 - .48 * (x - .106)) / .022)
    C = mix(C, rgb((255, 182, 149)), .44 * front * ss(1.6, .57, cheek))
    C = mix(C, rgb((227, 68, 48)), .96 * front * ss(1.12, .61, cheek + .92 * (brush - .49)))
    C = mix(C, rgb((246, 108, 63)), .65 * front * ss(.015, .006, abs(x - .112 + (z - 1.61) * -.32))
            * ss(1.58, 1.594, z) * ss(1.65, 1.644, z))
    return H.look(P, C, mix, (115, 94, 217), (37, 25, 82), lash=(17, 12, 35),
                  white=(255, 255, 255), x0=.078, z0=1.638, w=.0415, top=.023, bot=.026,
                  lid=(.0145, .023), lean=-.035, iw=.0215, ih=.024, dx=-.013, dz=.001,
                  pupil=.45, hl=((.39, .06, .16, .15), (-.21, -.6, .15, .115)),
                  th=.0063, wing=.027, wslope=.06, low=.07, dbl=False,
                  brow=(1.671, .119, .0022, .033, (205, 103, 54)),
                  mouth=(1.552, .0105, -28, .0026), mcol=(157, 51, 34), nose=None)


def paint_hair(part, P, N, C, noise):
    x, y, z = P.T
    a = np.arctan2(abs(x), .013 - y)
    u = np.sin(a) * 14 + 2.65 * z
    strand = noise(np.c_[u, np.cos(a) * 16, z * 3])
    fine = noise(np.c_[u * 3.1, np.cos(a) * 47, z * 4])
    C = mix(rgb((23, 33, 61)), rgb((57, 68, 94)), ss(1.57, 1.794, z))
    C = mix(C, rgb((16, 24, 49)), .38 * ss(.47, .60, strand) + .26 * ss(.66, .79, fine))
    C = mix(C, rgb((87, 109, 156)), .27 * ss(.40, .28, fine))
    # 前髪に小さな菱形の光、後ろの丸みに青い光を散らす。
    gleam = np.abs(z - 1.814 - .012 * np.sin(8 * a))
    diamond = np.abs((a * 4.4) % 1. - .49) * 2
    width = .019 * (.6 + .4 * np.cos(a * 7))
    mask = ss(1.06, .86, 1.53 * diamond + gleam / (width + .002))
    C = mix(C, rgb((234, 221, 207)), .82 * mask * ss(.71, .35, a))
    C = mix(C, rgb((143, 166, 208)), .58 * mask * ss(2.14, 2.68, a))
    if part == 'hair':
        lining = (N[:, 0] * x + N[:, 1] * (y - .017)) < 0
        C = mix(C, COL['hairin'], .94 * lining * ss(1.66, 1.48, z))
    return C


def paint_ear(P, N, noise):
    x, y, z = P.T
    q = noise(P * [95, 68, 14])
    v = z + .042 * (q - .51)
    C = mix(rgb((255, 159, 58)), rgb((92, 54, 36)), ss(1.83, 1.962, v))
    C = mix(C, rgb((54, 33, 29)), ss(1.95, 2.11, v))
    x0 = np.interp(z, [1.77, 1.82, 1.925, 2.032, 2.105], [.121, .118, .112, .099, .084])
    w = np.interp(z, [1.78, 1.82, 1.925, 2.032, 2.088, 2.097], [.056, .05, .041, .022, .007, -.005])
    edge = abs(x - x0) - w
    f = ss(.2, -.22, N[:, 1])
    C = mix(C, rgb((55, 26, 21)), ss(.006, .003, edge) * f)
    C = mix(C, COL['earin'], ss(.002, -.001, edge) * f)
    return mix(C, rgb((226, 202, 184)), ss(2.016, 2.067, v) * ss(-.005, -.014, edge) * f)


def paint_dress(P, N, C, noise):
    x, y, z = P.T
    a = np.arctan2(x, .012 - y)
    top = 1.345 + .036 * H.zig(a * 1.53 + .3)
    hem = 1.252 + .027 * H.zig(a * 1.6 + .05)
    g = noise(np.c_[a * 15, z * 15, z * 3])
    sash = mix(rgb((50, 38, 94)), rgb((91, 73, 148)), ss(.05, .79, g))
    sash = mix(sash, rgb((52, 38, 103)), .88 * ss(1.306, 1.29, z))
    sash = mix(sash, rgb((137, 117, 186)), .38 * ss(.59, .72, g) * ss(1.295, 1.309, z))
    C = mix(C, rgb((157, 180, 215)), .62 * ss(.003, -.005, z - hem) * ss(-.032, -.013, z - hem))
    C = mix(C, sash, ss(-.003, .003, z - hem) * ss(.003, -.003, z - top))
    C = mix(C, COL['skin'], ss(1.438, 1.452, z))
    C = mix(C, rgb((71, 83, 134)), ss(.007, .002, abs(z - 1.398 - 1.08 * x)) * (a < 1.1))
    mark = .984 + .028 * H.zig(x * 15 + .23) + .07 * x
    C = mix(C, rgb((125, 165, 212)), .9 * ss(.008, .002, abs(z - mark)) * ss(.109, .061, x) * (y < 0))
    return C


def paint_hem(P, N, C, noise):
    x, y, z = P.T
    a = np.arctan2(x, .022 - y)
    inside = ss(.03, -.07, N[:, 0] * x + N[:, 1] * (y - .02))
    edge = ss(.013, -.011, z - (.737 + .044 * np.sin(3 * a) + .055 * H.zig(3 * a + z)))
    t = ss(.61, .90, noise(np.c_[a * 5 + z * 4, z * 2, x * 4]))
    C = mix(C, rgb((160, 194, 230)), np.maximum(.81 * edge, .80 * t))
    C = mix(C, COL['blue'], ss(.53, .42, z) * (.4 + .4 * np.sin(12 * a)))
    fold = abs(np.sin(8.1 * a + 5.4 * z - .8))
    C = mix(C, rgb((127, 166, 218)), .63 * ss(.2, .035, fold) * ss(.798, .526, z))
    return mix(C, rgb((122, 158, 207)), inside)


def paint_lamp(P, C, noise):
    x, y, z = (P - LAMP).T
    r, a = np.hypot(x, y), np.arctan2(x, -y)
    g = noise(np.c_[a * 7, z * 13, r * 11])
    # 灯の中心は黄白、上下の縁は赤橙。後ろまで紙の細い横筋が回る。
    end = abs(z) + .047 * (g - .5)
    C = mix(rgb((255, 108, 8)), rgb((255, 201, 41)), ss(.149, .048, end))
    C = mix(C, rgb((255, 244, 136)), .87 * ss(.54, .78, g) + .47 * ss(.135, .092, r))
    C = mix(C, COL['lampd'], .28 * ss(.84, .99, np.cos(z * 158)))
    f = ss(-.024, -.062, y)
    px = abs(x)
    blush = np.hypot((px - .106) / .032, (z + .025 - .13 * x) / .049)
    C = mix(C, rgb((206, 50, 8)), ss(1.12, .67, blush) * f)
    glow = np.hypot(x / .098, (z + .038) / .072)
    C = mix(C, rgb((255, 103, 13)), .98 * ss(1.12, .93, glow) * ss(-.067, .012, z) * f)
    # 提灯は顔を少し傾け、片方の眉と片方の目だけ高くする。
    brow = ss(.01, .005, abs(z - .077 + .23 * x)) * ss(.029, .022, abs(px - .036))
    eye = ss(.014, .006, abs(z - .036 + x * .27 + 15 * (px - .04)**2)) * ss(.038, .03, abs(px - .04))
    smile = ss(.011, .006, abs(z + .076 - 3.7 * x**2)) * ss(.078, .069, px)
    smile *= ss(.004, .01, abs(x + .022))
    tooth = ss(-.038, -.047, z - .26 * x + 1.69 * abs(x - .001)) * ss(-.082, -.073, z)
    C = mix(C, rgb((48, 20, 13)), np.maximum.reduce([eye, brow, smile, tooth]) * f)
    wood = mix(rgb((44, 27, 26)), rgb((91, 57, 43)), ss(.5, -.45, np.sin(a * 4.8)))
    return mix(C, wood, ss(.135, .141, z) + ss(-.133, -.138, z))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part.startswith('tail'):
        return paint_tail(int(part[-1]), P, N, noise)
    if part == 'head':
        return paint_face(P, C, noise)
    if part in ('hair', 'locks', 'bangs'):
        return paint_hair(part, P, N, C, noise)
    if part == 'ears':
        return paint_ear(P, N, noise)
    if part == 'leaf':
        w = x - .80 * (z - 1.876)
        line = abs(np.sin(180 * (z - abs(w) * .47)))
        C = mix(C, rgb((14, 81, 46)), .56 * ss(.011, .026, abs(w)))
        return mix(C, rgb((153, 217, 106)), .8 * ss(.007, .002, abs(w)) + .35 * ss(.6, .23, line))
    if part == 'dress':
        return paint_dress(P, N, C, noise)
    if part == 'hem':
        return paint_hem(P, N, C, noise)
    if part == 'collar':
        return mix(C, rgb((206, 226, 250)), ss(1.461, 1.412, z))
    if part in ('legs', 'arm'):
        f = noise(P * [46, 39, 9])
        C = mix(C, rgb((65, 39, 33)), .38 * ss(.58, .72, f))
        if part == 'arm':
            tip = ss(-.035, -.053, x) * ss(1.072, 1.081, z)
            crease = ss(.008, .002, abs(z - 1.078 - .38 * x - .008 * H.zig(39 * x)))
            C = mix(C, rgb((48, 26, 27)), .54 * crease * ss(.028, -.033, x))
            C = mix(C, COL['purple'], tip)
            C = mix(C, COL['orange'], ss(1.243, 1.25, z - .011 * H.zig(13 * x)))
            return mix(C, COL['white'], ss(1.28, 1.287, z))
        a = np.arctan2(x - .07, -y)
        C = mix(C, rgb((255, 151, 57)), ss(-.004, .005, z - .623 - .046 * H.zig(1.47 * a + .27)))
        strap = ss(.014, .007, abs(z - .15 - .72 * abs(x - .07)))
        return mix(C, rgb((21, 15, 29)), strap * (y < .015))
    if part == 'geta':
        C = mix(C, rgb((30, 23, 49)), ss(.067, .072, z))
        return mix(C, rgb((118, 73, 181)), ss(.112, .118, z))
    if part == 'lamp':
        return paint_lamp(P, C, noise)
    if part == 'cord':
        u, v, h = (P - LAMP).T
        C = mix(C, rgb((45, 28, 91)), ss(.01, .13, -h) * .52 + .32 * np.cos(u * 167 + h * 11))
        C = mix(C, COL['black'], ss(-.146, -.16, h))
        C = mix(C, COL['orange'], ss(-.222, -.236, h))
        return mix(C, COL['cream'], ss(-.238, -.286, h - 1.25 * u))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        height = np.zeros(len(q))
        if part in ('hair', 'bangs', 'locks'):
            height = .0011 * noise(q * [67, 58, 6])
        elif part.startswith('tail'):
            height = .0010 * noise(q * [37, 33, 42])
        elif part == 'lamp':
            height = .00065 * np.cos((q[:, 2] - LAMP[2]) * 158)
        rough = {'leaf': .58, 'hair': .74, 'lamp': .65, 'geta': .58}.get(part, .86)
        return height, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return f
