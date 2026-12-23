"""ゼウス。太陽冠と髭を彫った金面、雷光をまとう二重の法衣。"""
from functools import lru_cache

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from sculpt import Part, smoothstep as ss, spline
from god import MOTION, BONES, BONE_R, grid_faces, bell, sheets

NAME = 'zeus_ssr'
EXTRA = {'glow': .76, 'dim': .69}
SHADE = (.78, .62, .43)
CRISP = True
TEXEL = {'mantle': 1.05, 'lining': .95, 'collar': 1.8, 'hood': 1.35,
         'mask': 2.75, 'rays': 1.74, 'beard': 2.1, 'eyes': 4.1}
PALETTE = {
    'silk': (255, 239, 196), 'pearl': (255, 255, 236), 'wheat': (209, 177, 117),
    'fold': (157, 120, 65), 'umber': (89, 53, 15), 'flax': (181, 153, 103),
    'cream': (255, 248, 81), 'gold': (246, 181, 0), 'sun': (255, 226, 0),
    'amber': (156, 100, 0), 'ochre': (94, 59, 1), 'brown': (62, 35, 2),
    'dark': (32, 9, 3), 'fire': (222, 43, 0), 'spark': (255, 125, 2),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}


def mix(a, b, amount):
    if isinstance(a, str):
        a = COL[a]
    if isinstance(b, str):
        b = COL[b]
    return a + (b - a) * np.clip(amount, 0, 1)[..., None]


# 高さから断面の半径（左右、後ろ、前）、前後の金縁の位置を求める。
# 裾は大きく左右へ張り出した後、内に巻いて裏地を見せる。
PROFILE = PchipInterpolator(
    [.04, .17, .30, .41, .57, .74, .94, 1.13, 1.34, 1.47, 1.61, 1.74],
    [[.971, .805, .645, .787, .706], [1.039, .787, .619, .722, .633],
     [1.071, .751, .589, .567, .508], [1.020, .709, .539, .461, .416],
     [.861, .622, .496, .353, .306], [.691, .523, .438, .276, .211],
     [.527, .433, .374, .213, .127], [.410, .357, .318, .168, .071],
     [.324, .294, .266, .139, .025], [.282, .265, .248, .124, .013],
     [.249, .237, .227, .111, .009], [.227, .216, .210, .109, .009]])

HEM = PchipInterpolator(
    [0, .05, .10, .19, .30, .40, .51, .62, .70, .79, .88, .945, 1],
    [.199, .266, .298, .265, .311, .330, .265, .265, .248, .287, .243, .251, .118])
UNDER_HEM = PchipInterpolator(
    [0, .012, .036, .087, .133, .209, .278, .337, .41, .465, .56, .72, .91, 1],
    [.338, .330, .262, .052, .169, .223, .245, .249, .248, .239, .250, .284, .342, .434])


def section(z):
    rx, back, front, xf, xb = np.moveaxis(PROFILE(z), -1, 0)
    return rx, back, front, np.pi - np.arcsin(xf / rx), np.arcsin(xb / rx)


def collar_lines(a):
    # 背の中央を高く、こめかみの下で立てて前端を斜めに落とす。
    low = 1.396 - .037 * ss(.0, 1.54, a) - .049 * ss(1.54, 2.68, a)
    high = 1.636 - .045 * ss(.0, 1.45, a) + .077 * bell((a - 1.85) / .39)
    high -= .072 * ss(1.90, 2.68, a)
    return low, high


def hem(u):
    edge = ss(.045, .117, u) * ss(.946, .888, u)
    tatters = sum(k * bell((u - c) / w) for c, w, k in [
        (.125, .026, -.051), (.169, .009, .022), (.232, .012, -.042),
        (.345, .044, -.071), (.423, .020, -.033), (.50, .026, -.043),
        (.604, .032, .048), (.727, .022, -.080), (.817, .014, .041), (.89, .020, -.036)])
    return HEM(u) + edge * (tatters + .014 * np.cos(u * 135))


def garment(u, v):
    # 二枚の前垂れは後ろで重ならず、背中の長い襞を挟んで大きく開く。
    top = collar_lines(u * 2.735)[0] + .049
    z = top * (1 - v) + hem(u) * v
    rx, rb, rf, af, ab = section(z)
    a = ab + u * (af - ab)
    ry = np.where(a > np.pi / 2, rf, rb)
    w = u + .016 * np.sin(v * 5.1 - u * 10)
    edge = np.minimum(u, 1 - u)
    drape = (.42 * np.sin(28 * w + .8) + .5 * np.cos(15 * w - 3 * v)
             + .23 * np.cos(53 * w + v)) * ss(0, .11, edge)
    r = (.021 + .079 * v**2) * drape
    turn = ss(.74, 1, v) * ss(.05, .22, edge)
    r -= .087 * turn * ss(.87, .999, v)
    r += .010 * bell((edge - .016) / .014)
    x = (rx + r) * np.sin(a)
    y = .02 + (ry + r) * np.cos(a)
    return np.stack([x, y, z], -1)


def under_hem(u):
    fray = .011 * np.sin(97*u) + .018 * np.cos(56*u + 1)
    return UNDER_HEM(u) + fray * ss(.113, .17, u) * ss(.66, .48, u)


def underrobe(u, v):
    # 二本の長い剣先へ向けた裁ち込みは、裾に近い段だけで曲げる。
    # 上の段まで引くと、薄い裏地が細長い三角形に分かれてしまう。
    z = 1.51 - 1.24 * v + (under_hem(u) - .27) * v**5
    rx, rb, _, _, _ = section(z)
    a = 1.364 * u
    # 背縫いの山、左右の谷から外へ流れる斜めの襞。
    f = u + v * .043 * np.sin(8 * u)
    r = .021 * np.cos(17 * f) + .013 * np.cos(32 * f)
    r *= .28 + .72 * v
    r += .231 * ss(.49, .055, z) * ss(.47, .02, u)
    r += .023 * np.sin(39 * u + 6 * v) * ss(.115, .28, u) * ss(.69, .48, u) * v**4
    x = (rx * .853 + r) * np.sin(a)
    y = .02 + (rb * .853 + r) * np.cos(a)
    return np.stack([x, y, z], -1)


def collar(u, v):
    a = u * (2.71 + .091 * v)
    low, high = collar_lines(a)
    z = high + (low - high) * v
    rx, rb, rf, _, _ = section(z)
    ry = np.where(a > np.pi / 2, rf, rb)
    # 上下に打ち出した丸縁、前の立ち襟を外に折り返す。
    r = .023 + .011 * (bell((v - .045) / .039) + bell((v - .956) / .039))
    r += .013 * bell((u - .977) / .019) + .026 * u**9 * (1 - v)
    return np.stack([(rx + r) * np.sin(a), .02 + (ry + r) * np.cos(a), z], -1)


def hood(u, v):
    a = u * np.pi
    _, top = collar_lines(a)
    z = 1.955 * (1 - v) + (top - .094) * v
    radius = .244 * np.sin(v * 1.77)**1.06
    radius *= 1 - .128 * ss(.80, .98, v)
    # 一筋の折り返しが中心から左右に下る。
    fold = z + .26 * radius * (1 - np.cos(a))
    radius += .018 * bell((fold - 1.681) / .019) - .011 * bell((fold - 1.705) / .018)
    radius += .011 * np.cos(5 * a) * ss(.14, .75, v)
    return np.stack([radius * np.sin(a), .02 + radius * np.cos(a) - .159 * (1 - v)**2, z], -1)


class Hood(Part):
    def mesh(self, half):
        # 頭巾は中まで詰め、先端から後頭部へ途切れず布を回す。
        a, b = np.linspace(0, 1, 97), np.linspace(.04, 1, 91)
        p = hood(*np.meshgrid(a, b, indexing='ij'))
        idx = np.arange(len(a) * len(b)).reshape(p.shape[:2])
        p[:, 0] = [0, -.139, 1.955]
        idx[:, 0] = 0
        tri = grid_faces(idx)
        cap = np.c_[idx[:-1, -1], idx[1:, -1], np.full(len(a) - 1, idx.size)]
        tri = np.vstack([tri[tri[:, 0] != tri[:, 1]], cap])
        p = np.vstack([p.reshape(-1, 3), [0, .02, 1.482]])
        ids, faces = np.unique(tri.ravel(), return_inverse=True)
        return p[ids], faces.reshape(-1, 3)


class Cloth(Part):
    """表から折り返しまでつながった、厚さのある布・襟。"""
    def __init__(self, name, shape, samples, thickness, tris, bones, split=False):
        super().__init__(name, voxel=.0003, tris=tris)
        if isinstance(bones, str):
            self.bone = bones
        else:
            self.bones = bones
        self.shape, self.samples, self.thickness, self.split = shape, samples, thickness, split

    def mesh(self, half):
        nu, nv = self.samples
        u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
        p = self.shape(u, v)
        index = np.arange(nu * nv).reshape(nu, nv)
        # ひだの山に沿って内面を縮める。裁ち端が強く反っても表裏が入れ替わらない。
        radial = p - [0, .02, 0]
        radial[..., 2] = 0
        radial /= np.maximum(np.linalg.norm(radial, axis=-1, keepdims=True), 1e-8)
        inner = p - self.thickness * radial
        top = grid_faces(index)
        rim = np.r_[index[:, 0], index[-1, 1:], index[-2::-1, -1]]
        if self.split:
            rim = np.r_[rim, index[0, -2::-1]]
        size = nu * nv
        walls = grid_faces(np.stack([rim, rim + size]))
        T = np.vstack([top, top[:, ::-1] + size, walls])
        P = np.vstack([p.reshape(-1, 3), inner.reshape(-1, 3)])
        return P, T


def features(x, z):
    """眉尻の鋭い上瞼と、ふくらんだ下瞼が作る目の輪郭。"""
    t = (x - .065) / .049
    axis = z - 1.719 - .342 * (x - .065)
    r = np.abs(t)**1.62 + ((axis + .003 * t**2) / .020)**2
    lid = 1.739 + .35 * (x - .065) - .011 * np.exp(-x / .017)
    lip = 1.608 - .018 * (abs(x) / .058)**2.45
    return t, axis, r, lid, lip


class Mask(Part):
    def mesh(self, half):
        # 額・顎の先に細長い面が集中しないよう、半分の八面体を球面分割。
        from trimesh.remesh import subdivide
        p = np.array([[1., 0, 0], [0, 1, 0], [0, 0, 1], [0, -1, 0], [0, 0, -1]])
        tri = np.array([[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1]])
        for _ in range(7):
            p, tri = subdivide(p, tri)
            p /= np.linalg.norm(p, axis=1, keepdims=True)
        side, depth, height = p.T
        z = 1.709 + .209 * height
        x = .171 * side * (1 + .13 * height**2)
        x *= 1 - .18 * ss(1.693, 1.553, z)
        y = -.221 + .106 * depth * (1 + .10 * height**2)
        _, _, r, lid, lip = features(x, z)
        # 低い眼底、額から連続する眉弓と長い鼻。口元は甲冑のように角を立てる。
        relief = .010 * bell(r * .78) - .004 * bell((r - 1.42) / .40)
        relief -= .019 * bell((z - lid - .013) / .017)
        relief -= .012 * bell((z - lid - .045) / .014)
        relief -= .015 * bell((x - .090) / .047) * bell((z - 1.675) / .031)
        cheek = x - .100 - .64 * (z - 1.629)
        relief -= .018 * bell(cheek / .015) * ss(1.56, 1.62, z) * ss(1.716, 1.677, z)
        relief -= .035 * bell((x / .017)**1.6) * ss(1.79, 1.644, z) * ss(1.629, 1.642, z)
        relief -= .010 * bell(x / .013) * bell((z - 1.646) / .014)
        relief -= .012 * bell((x - .021) / .011) * bell((z - 1.644) / .010)
        relief -= .012 * bell((z - lip + .012) / .010) * ss(.072, .047, x)
        relief -= .035 * bell(x / .061) * bell((z - 1.586) / .041)
        y += relief * ss(.0, .44, -depth)
        return np.stack([x, y, z], -1), tri


class Eyes(Part):
    def mesh(self, half):
        # 目頭と目尻を絞った赤いレンズ。上瞼に沿って持ち上げ、眼窩へ埋める。
        t, a = np.meshgrid(np.linspace(-1, 1, 93), np.linspace(0, 2*np.pi, 48, endpoint=False),
                           indexing='ij')
        x = .066 + .052 * t
        radius = np.maximum(0, 1 - t**2)**.72
        y = -.318 + .013 * t + .006 * t**2 - .017 * radius * np.cos(a)
        z = 1.720 + .017 * t - .003 * t**2 + .020 * radius * np.sin(a)
        p = np.stack([x, y, z], -1)
        idx = np.arange(x.size).reshape(x.shape)
        idx[0] = 0
        idx[-1] = idx[-1, 0]
        tri = grid_faces(np.c_[idx, idx[:, 0]])
        tri = tri[(tri[:, 0] != tri[:, 2]) & (tri[:, 1] != tri[:, 2])]
        ids, faces = np.unique(tri.ravel(), return_inverse=True)
        return p.reshape(-1, 3)[ids], faces.reshape(-1, 3)


# 各列は中心線と幅・厚み。中央の刃は半身を作り、こめかみには短い副光条を重ねる。
RAYS = [
    [(0, -.313, 1.744, .002, .002), (0, -.306, 1.843, .059, .050),
     (0, -.277, 1.943, .036, .034), (0, -.224, 2.047, .001, .001)],
    [(.021, -.309, 1.748, .008, .006), (.067, -.289, 1.829, .046, .044),
     (.098, -.262, 1.897, .035, .032), (.134, -.215, 1.978, .001, .001)],
    [(.055, -.300, 1.768, .004, .004), (.117, -.266, 1.816, .049, .046),
     (.173, -.244, 1.856, .035, .033), (.238, -.205, 1.903, .001, .001)],
    [(.098, -.270, 1.732, .009, .007), (.152, -.244, 1.759, .043, .036),
     (.217, -.204, 1.781, .032, .027), (.281, -.171, 1.792, .001, .001)],
    [(.109, -.271, 1.685, .005, .004), (.173, -.241, 1.713, .030, .034),
     (.229, -.200, 1.717, .025, .024), (.289, -.164, 1.714, .001, .001)],
    [(.082, -.276, 1.627, .009, .005), (.124, -.273, 1.666, .025, .029),
     (.181, -.240, 1.688, .018, .022), (.236, -.201, 1.693, .001, .001)],
    [(.010, -.295, 1.724, .002, .003), (.061, -.315, 1.756, .020, .031),
     (.135, -.283, 1.779, .022, .028), (.196, -.265, 1.795, .001, .001)],
    [(.091, -.248, 1.738, .010, .005), (.137, -.206, 1.797, .051, .036),
     (.168, -.184, 1.862, .001, .001)],
]
BEARD = [
    [(0, -.259, 1.591, .052, .045), (0, -.285, 1.510, .063, .058),
     (0, -.281, 1.432, .032, .039), (0, -.263, 1.364, .001, .001)],
    [(.034, -.255, 1.611, .032, .039), (.059, -.273, 1.525, .050, .051),
     (.062, -.258, 1.464, .033, .042), (.037, -.240, 1.396, .001, .002)],
    [(.121, -.261, 1.681, .014, .015), (.102, -.274, 1.628, .018, .025),
     (.095, -.261, 1.545, .023, .029), (.083, -.248, 1.449, .001, .001)],
    [(.021, -.298, 1.581, .019, .022), (.028, -.319, 1.531, .028, .033),
     (.033, -.314, 1.493, .026, .029), (.010, -.305, 1.432, .001, .002)],
    [(.060, -.281, 1.593, .023, .018), (.067, -.301, 1.537, .026, .025),
     (.072, -.301, 1.506, .023, .021), (.058, -.296, 1.464, .001, .001)],
    # 口髭は口角に沿って左右に流し、頬の下で小さく跳ね上げる。
    [(.002, -.328, 1.619, .005, .008), (.031, -.333, 1.632, .018, .024),
     (.060, -.319, 1.614, .017, .021), (.074, -.309, 1.589, .011, .014),
     (.088, -.280, 1.595, .001, .002)],
]


class Locks(Part):
    """稜の走る金の光条と、渦を巻く髭の束を中心線に沿って削り出す。"""
    def mesh(self, half):
        vertices, faces = [], []
        offset = 0
        rays = self.name == 'rays'
        for i, curve in enumerate(RAYS if rays else BEARD):
            line = spline(curve, 16)
            mid = i == 0
            a = np.linspace(0, np.pi if mid else 2 * np.pi, 25 if mid else 48, endpoint=mid)[None, :]
            t = np.linspace(0, 1, len(line))[:, None]
            x, y, z, w, h = line.T[:, :, None]
            dx, dz = np.gradient(x, axis=0), np.gradient(z, axis=0)
            length = np.hypot(dx, dz)
            sign = 1 if rays else -1
            sx, sz = sign * dz / length, -sign * dx / length
            w = w.clip(.0007)
            h = h.clip(.0007)
            if rays:
                r = 1 / ((np.hypot(np.sin(a), .052) + np.hypot(np.cos(a), .045)) - .047)
                r = r + .021 * np.cos(12 * a) * np.sin(np.pi * t)
            else:
                r = 1 + .079 * np.cos(7 * a + 6 * t) + .033 * np.cos(12 * a + 9 * t)
                if mid:
                    r = 1 + .081 * np.cos(7 * a) * np.cos(7 * t)
            s = w * r * np.sin(a)
            px = x + sx * s
            p = np.stack([np.maximum(px, 0), y - h * r * np.cos(a), z + sz * s], -1)
            index = np.arange(px.size).reshape(px.shape)
            if not mid:
                index = np.c_[index, index[:, 0]]
            top = grid_faces(index)
            cap = np.vstack([np.c_[np.full(len(end)-1, px.size + j), end[1:], end[:-1]]
                             for j, end in enumerate([index[0], index[-1, ::-1]])])
            T = np.vstack([top, cap[:, ::-1]])
            faces.append(offset + (T[:, ::-1] if rays else T))
            vertices.append(np.vstack([p.reshape(-1, 3), line[[0, -1], :3]]))
            offset += len(vertices[-1])
        return np.vstack(vertices), np.vstack(faces)


def parts():
    bones = ['hips', 'spine', 'chest', 'cape1', 'cape2', 'skirt']
    cap = Hood('hood', voxel=.00002, tris=666)
    cap.bones = ['chest', 'neck', 'head']
    return [
        Cloth('mantle', garment, (304, 175), .019, 2490, bones, split=True),
        Cloth('lining', underrobe, (150, 131), .019, 1130, ['hips', 'spine', 'chest']),
        Cloth('collar', collar, (246, 105), .034, 1010, 'chest'),
        cap,
        Mask('mask', voxel=.0001, tris=1190, bone='head'),
        Eyes('eyes', voxel=.0001, tris=218, bone='head'),
        Locks('rays', voxel=.00002, tris=960, bone='head'),
        Locks('beard', voxel=.0002, tris=1050, bone='head'),
    ]


def displace(part, P, N):
    return np.zeros(len(P))


def gilt(t):
    """焼き色を残した谷から、稜に乗る黄白色の照りまで。"""
    c = mix('brown', 'amber', ss(-.14, .34, t))
    c = mix(c, 'gold', ss(.29, .61, t))
    c = mix(c, 'sun', ss(.59, .87, t))
    return mix(c, 'cream', ss(.82, 1.12, t))


def mask_paint(P, N, noise):
    x, y, z = P.T
    _, _, r, lid, lip = features(x, z)
    ny, nz = -N[:, 1], N[:, 2]
    grain = noise(P * 130) - .5
    tone = .21 + .39 * ny + .39 * nz + .34 * grain
    tone += .17 * bell((z - 1.68) / .018) + .27 * bell((z - lid - .016) / .009)
    tone -= .27 * bell((z - lid - .004) / .0065)
    tone += .37 * bell(x / .011) + .30 * bell((z - 1.803) / .036)
    tone -= .27 * bell((x - .022) / .005) * ss(1.748, 1.708, z) * ss(1.624, 1.65, z)
    tone -= .23 * bell((z - 1.656 + .29 * x) / .011)
    cheek = x - .087 - .78 * (z - 1.636)
    plane = ss(1.581, 1.641, z) * ss(1.71, 1.677, z)
    tone += (.32 * bell((cheek - .018) / .009) - .24 * bell(cheek / .007)) * plane
    C = gilt(tone)
    # 下がった口角と鼻の下の蔭。額と鼻・下唇の正中に細い反射を入れる。
    C = mix(C, 'brown', ss(.006, .001, abs(z - 1.633 - .42*x)) * ss(.026, .019, x))
    C = mix(C, 'cream', .51 * bell((z - lip + .011) / .007) * ss(.057, .025, x))
    C = mix(C, 'brown', ss(.007, .002, abs(z - lip)) * ss(.077, .054, x))
    C = mix(C, 'ochre', .86 * ss(1.91, 1.16, r))
    C = mix(C, 'dark', ss(1.36, .97, r))
    return mix(C, 'ochre', ss(-.247, -.173, y))


def eye_paint(P):
    t, h, r, _, _ = features(P[:, 0], P[:, 2])
    eye = mix('dark', 'fire', ss(1.11, .28, r))
    eye = mix(eye, 'spark', .88 * bell((t + .12) / .41) * bell((h - .002) / .010))
    return mix(eye, 'sun', .89 * bell((t + .18) / .15) * bell((h - .003) / .005))


def lock_paint(part, P, N, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'rays':
        a = np.arctan2(x, z - 1.706)
        t = .32 - .31 * (nx * np.cos(a) - nz * np.sin(a)) + .19 * nz
        t += .22 * np.abs(ny) - .18 * ss(-.24, -.15, y)
        t += .28 * ss(.78, .99, np.abs(ny))
        t += .22 * bell(a / .105) + .10 * bell((z - 1.772 - .38 * x) / .013)
        t += .37 * bell(x / .012) * bell((z - 1.86) / .105)
        fiber = noise(np.c_[a * 98, np.hypot(x, z - 1.706) * 19, y * 13])
    else:
        t = .37 - .24 * ny + .36 * nz + .135 * np.cos(x * 303 + z * 37)
        t -= .14 * ss(1.512, 1.373, z) + .22 * ss(-.276, -.224, y)
        t += .12 * bell((z - 1.531) / .042)
        t -= .10 * ss(1.56, 1.585, z)
        fiber = noise(P * [197, 90, 41] + .84 * np.sin(z * 74)[:, None])
    t += .54 * (fiber - .5) + .29 * (noise(P * 190) - .5)
    return gilt(t)


@lru_cache(maxsize=1)
def scrolls():
    # 背の中央から二股に立ち上がる茎、内側へ巻く葉、上段の小さな渦。
    stems = [
        [(0, .072), (.064, .18), (.067, .48), (.116, .613), (.224, .586),
         (.316, .426), (.422, .309), (.591, .295), (.67, .413), (.622, .541),
         (.514, .554), (.454, .469), (.498, .412), (.553, .44)],
        [(.069, .338), (.126, .168), (.27, .132), (.338, .208), (.296, .297)],
        [(.313, .426), (.266, .569), (.349, .646), (.59, .612),
         (.75, .510), (.889, .525), (1, .644)],
        [(.566, .299), (.746, .21), (.906, .265), (.903, .383), (.814, .403), (.79, .33)],
        [(0, .706), (.114, .864), (.298, .88), (.453, .78), (.617, .757),
         (.708, .844), (.869, .874), (1, .788)],
    ]
    veins = [
        [(.135, .206), (.154, .415), (.227, .471), (.249, .34), (.18, .27)],
        [(.234, .132), (.35, .104), (.448, .179), (.407, .28)],
        [(.345, .137), (.531, .152), (.766, .105)],
        [(.07, .72), (.193, .815), (.273, .775), (.218, .726)],
        [(.44, .889), (.566, .825), (.662, .879)],
        [(.682, .538), (.772, .615), (.932, .594)],
        [(.854, .881), (.822, .794), (.90, .78)],
    ]
    return [cKDTree(np.vstack([spline(path, 56) for path in group])) for group in (stems, veins)]


def angles(P):
    x, y, z = P[:, 0], P[:, 1] - .02, P[:, 2]
    rx, rb, rf, af, ab = section(z)
    return np.arctan2(x / rx, y / np.where(y > 0, rb, rf)), ab, af


def chasing(P):
    a, _, _ = angles(P)
    low, high = collar_lines(a)
    v = (P[:, 2] - low) / (high - low)
    s = 1 - abs((a / 1.016) % 2 - 1)
    q = np.c_[s, v]
    d1, d2 = [tree.query(q)[0] for tree in scrolls()]
    edge = np.minimum(np.minimum(1-v, v), (2.71 + .091 * (1 - v) - a) * 1.11)
    d1 = np.minimum(d1, np.minimum(abs(v - .693), np.abs(edge - .093)))
    groove = np.maximum(ss(.025, .004, d1), .72 * ss(.018, .002, d2))
    relief = bell((d1 - .036) / .019) + .57 * bell((d2 - .024) / .014)
    return a, v, edge, groove, relief


def collar_paint(P, N, noise):
    a, v, edge, line, fillet = chasing(P)
    outside = P[:, 0] * N[:, 0] + (P[:, 1] - .02) * N[:, 1]
    tone = .57 + .09 * np.cos(5 * a) + .082 * np.sin(15 * a + 5 * v)
    tone += .15 * bell(a / .38) - .23 * ss(1.52, 2.46, a) * v + .12 * N[:, 2]
    tone += .17 * fillet - .28 * line + .52 * (noise(P * 112) - .5)
    tone -= .23 * ss(1.48, 2.47, a) * ss(.91, .32, v)
    tone -= .17 * bell((a - 1.40) / .36) * ss(.88, .54, v)
    C = gilt(tone)
    rim = gilt(.65 + .46 * bell((edge - .045) / .028) - .36 * ss(.025, .004, edge))
    C = mix(C, rim, ss(.090, .067, edge))
    return mix(C, 'ochre', .82 * ss(.02, -.11, outside))


def hood_paint(P, N, noise):
    x, y, z = P.T
    h = z + .257 * x
    d = h + .017 * np.sin(23 * x + 12 * z)
    t = .64 + .27 * np.cos(13 * x) + .15 * N[:, 2] + .23 * (noise(P * [26, 26, 15]) - .5)
    t -= .46 * bell((d - 1.734) / .020) + .45 * bell((h - 1.664) / .011)
    t += .26 * bell((h - 1.684) / .012) + .15 * bell((d - 1.711) / .012)
    t -= .76 * ss(1.695, 1.635, h) + .13 * ss(.14, -.09, y)
    t -= .27 * bell((d - 1.834) / .019) * ss(.035, .151, x)
    t += .15 * (noise(P * [124, 47, 33]) - .5)
    C = mix('fold', 'silk', ss(-.09, .81, t))
    C = mix(C, 'pearl', ss(.56, 1.03, t))
    return mix(C, 'umber', .81 * ss(.01, -.118, y) * ss(1.924, 1.776, z))


@lru_cache(maxsize=2)
def lightning(inner):
    """布の上を横切る主放電と枝。途中で一本ずつ細く折り、分岐を作る。"""
    rng = np.random.default_rng(23)
    paths = [
        [(0, .95), (.056, .992), (.128, 1.098), (.174, 1.246), (.225, 1.31), (.243, 1.405)],
        [(.127, 1.1), (.19, 1.03), (.253, .898), (.321, .87), (.384, .70)],
        [(0, .547), (.077, .584), (.132, .683), (.201, .745), (.253, .898),
         (.424, 1.042), (.467, 1.125), (.536, 1.178), (.625, 1.268), (.684, 1.408)],
        [(.013, .28), (.111, .34), (.21, .35), (.259, .413), (.389, .529),
         (.455, .571), (.533, .717), (.645, .832), (.693, .98), (.784, 1.06),
         (.876, 1.197), (.94, 1.245), (1.02, 1.372)],
        [(.448, .573), (.54, .559), (.61, .482), (.729, .488), (.79, .537),
         (.896, .581), (1.018, .675)],
        [(.793, .538), (.766, .644), (.818, .744), (.847, .891), (.916, .926), (1.01, .977)],
        [(.846, .891), (.81, .998), (.784, 1.06), (.749, 1.197), (.72, 1.319)],
        [(.62, .482), (.663, .393), (.741, .349), (.842, .365), (.918, .311), (1, .277)],
    ]
    if inner:
        paths = [
            [(.02, 1.20), (.11, 1.27), (.36, 1.34)],
            [(.155, .857), (.23, .904), (.338, 1.053), (.49, 1.114)],
            [(.042, .553), (.224, .624), (.371, .761), (.687, .82)],
            [(.408, .358), (.53, .431), (.73, .471), (.88, .59)],
            [(.266, .356), (.405, .361), (.542, .316), (.68, .345)],
        ]
    strokes, widths = [], []

    def stroke(p0, p1, width, end, level=0):
        delta = p1 - p0
        d = np.linalg.norm(delta)
        if d > .006 and level < 8:
            mid = (p0 + p1) * .5 + rng.uniform(-.158, .158) * delta[::-1] * [-1, 1]
            w = (width + end) * .5 * rng.uniform(.89, 1.105)
            stroke(p0, mid, width, w, level + 1)
            stroke(mid, p1, w, end, level + 1)
        else:
            strokes.append(p0)
            widths.append(width)
    for path in paths:
        path = np.array(path) * [1.32, 1.]
        for p0, p1 in zip(path, path[1:]):
            stroke(p0, p1, .95, 1.12)
            for _ in range(2):
                point = p0 + (p1 - p0) * rng.uniform(.1, .86)
                off = (p1 - p0)[::-1] * rng.choice([-1, 1]) * [1, -1]
                stroke(point, point + off * rng.uniform(.19, .82), .69, .056)
    return cKDTree(strokes), np.asarray(widths)


def illuminate(C, u, z, mask, inner=False):
    tree, widths = lightning(inner)
    d, k = tree.query(np.c_[1.32 * u, z])
    d /= widths[k] * (.70 if inner else 1.)
    C = mix(C, 'gold', mask * .84 * bell(d / .040))
    C = mix(C, 'sun', mask * .98 * bell(d / .019))
    return mix(C, 'pearl', mask * ss(.0101, .0024, d))


def edging(u, ab, af, z):
    # 平金糸の帯に細い波形を刻み、二本の玉縁で挟む。
    d = np.minimum(u, 1 - u) * (af - ab) / (.228 - .08 * ss(.30, 1.39, z))
    cord = np.minimum(abs(d - .134), abs(d - .886))
    phase = z * 55 + 2.7 * d
    wave = d - .495 - .156 * np.sin(phase) - .035 * np.sin(phase * 2)
    return d, cord, bell(wave / .050)


def robe_paint(part, P, N, noise):
    x, y, z = P.T
    a, ab, af = angles(P)
    outside = ss(-.4, .2, (x * N[:, 0] + (y - .02) * N[:, 1]) / np.hypot(x, y - .02))
    if part == 'lining':
        u = a / 1.364
        f = u + .058 * np.sin(u * 6 + z * 6)
        fold = .21 * np.sin(14 * f) + .108 * np.cos(28 * f + 5 * z)
        fiber = noise(np.c_[f * 137, z * 7, a * 3])
        t = (.438 + .74 * fold + .32 * (fiber - .5) - .31 * ss(.028, .56, u)
             - .33 * ss(1.07, 1.432, z) + .119 * ss(.57, .21, z))
        t -= .125 * bell((u - .48 + .42 * (z - .38)) / .14)
        t -= .085 * outside * ss(.04, .24, u) * ss(.78, .29, z)
        C = mix('umber', 'flax', ss(-.15, .60, t))
        C = mix(C, 'silk', ss(.45, 1.17, t))
        C = mix(C, 'fold', ss(.022, .003, x) * ss(.95, .49, z))
        C = mix(C, 'cream', .56 * bell((x - .014) / .007) * ss(.75, .35, z))
        # 裏の裁ち端を細かい金糸で拾う。
        end = z - under_hem(np.clip(u, 0, 1))
        wear = ss(.085, .003, end + .07 * (fiber - .5)) * ss(.18, .065, z - .205)
        C = mix(C, 'gold', .43 * wear)
        C = mix(C, 'cream', .62 * bell((end - .009) / .008) * ss(.35, .17, z))
        spark = ss(.70, .93, noise(P * 116)) * ss(.10, .29, u)
        C = mix(C, 'sun', .83 * spark)
        return illuminate(C, u, z, (.84 - .21 * outside) * ss(.045, .21, u), True)

    u = np.clip((a - ab) / (af - ab), 0, 1)
    v = 1 - z / 1.49
    w = u + .016 * np.sin(5.1 * v - u * 10)
    fold = np.sin(w * 28 + .8) + .80 * np.cos(w * 15 - 3 * v) + .46 * np.cos(w * 53 + v)
    grain = noise(np.c_[w * 217, z * 11, w * 2])
    streak = noise(np.c_[w * 68, z * 6, z * 3])
    t = .595 + .135 * fold + .45 * (streak - .5) + .39 * (grain - .5)
    t -= .278 * ss(.97, .39, z) + .18 * ss(.27, .56, u) * ss(.95, .72, u)
    t -= .122 * bell((u - .14 + .035 * np.sin(5*z)) / .072)
    turn = z - .32 - .21 * np.sin(np.pi * u)
    t -= .62 * ss(.09, -.058, turn)
    C = mix('umber', 'wheat', ss(-.27, .50, t))
    C = mix(C, 'silk', ss(.30, .78, t))
    C = mix(C, 'pearl', .91 * ss(.64, .97, t))
    inside = mix('umber', 'flax', .45 + .13 * fold + .18 * grain - .17 * v)
    C = mix(inside, C, outside)
    C = mix(C, 'gold', (.17 + .2 * grain) * ss(.037, -.13, turn))
    d, cord, wave = edging(u, ab, af, z)
    grain2 = noise(P * 121)
    g = .538 + .08 * np.cos(d * 13) + .54 * (grain2 - .5) + .21 * (grain - .5) - .21 * wave
    g -= .34 * bell((cord - .151) / .047) + .26 * ss(.098, .002, d)
    g += .51 * bell(cord / .076)
    C = mix(C, 'ochre', .74 * ss(1.25, 1., d))
    C = mix(C, gilt(g), ss(1.026, .946, d))
    C = mix(C, 'cream', .77 * ss(.012, .002, abs(turn)))
    C = mix(C, 'sun', ss(.72, .96, grain2) * ss(.62, .321, z))
    return illuminate(C, u, z, .42 + .58 * outside)


def paint(part, P, N, C, noise):
    if part == 'mask':
        return mask_paint(P, N, noise)
    if part == 'eyes':
        return eye_paint(P)
    if part in ('rays', 'beard'):
        return lock_paint(part, P, N, noise)
    if part == 'collar':
        return collar_paint(P, N, noise)
    if part == 'hood':
        return hood_paint(P, N, noise)
    return robe_paint(part, P, N, noise)


def detail(part, HP, HN, Scales, noise):
    rough = {'mask': .41, 'rays': .35, 'collar': .37, 'beard': .46}.get(part, .79)

    def f(q):
        zero = np.zeros(len(q))
        if part == 'collar':
            _, _, _, line, raised = chasing(q)
            return .0014 * raised - .0026 * line, 1 - .24 * line, .5 - .21 * line, rough + .12 * line
        if part in ('mask', 'eyes'):
            return zero, zero + 1, zero + .5, zero + rough
        if part in ('mantle', 'lining'):
            a, ab, af = angles(q)
            u = (a - ab) / (af - ab) if part == 'mantle' else a / 1.364
            h = noise(np.c_[u * 103, q[:, 2] * 8, u * 3]) * .0013
            if part == 'mantle':
                d, cord, wave = edging(u, ab, af, q[:, 2])
                h += .0038 * bell(cord / .082) - .00115 * wave
                return h, zero + 1, zero + .5, rough - .41 * ss(1.01, .93, d)
            return h, zero + 1, zero + .5, zero + rough
        return noise(q * 93) * .0009, zero + 1, zero + .5, zero + rough
    return f
