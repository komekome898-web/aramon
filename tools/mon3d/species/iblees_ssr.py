"""イブリース。眠る羊の悪魔。白い羊毛を包む夜色の翼と、月の尾。"""
import numpy as np
from scipy.spatial import cKDTree

from ark import BONES as ARK_BONES, BONE_R as ARK_RADII, MOTION, Oval, shaving
from sculpt import Part, Blade, rot, spline, smoothstep as ss

NAME = 'iblees_ssr'
MOON_CENTER = (0, .639, .638)
MOON_RADII = (.48, .466, .472)
CRISP = True
EXTRA = {'glow': .79, 'dim': .59}
SHADE = (.62, .46, .76)
PALETTE = {
    'skin': (255, 254, 255), 'pearl': (203, 201, 229), 'lilac': (191, 139, 193),
    'mauve': (137, 77, 157), 'purple': (137, 81, 221), 'violet': (87, 44, 133),
    'mask': (71, 64, 86), 'ink': (39, 34, 55), 'nose': (49, 44, 63),
    'lash': (255, 244, 173), 'hoof': (72, 65, 86), 'sole': (42, 35, 57),
    'horn': (142, 114, 97), 'hornlight': (153, 119, 99), 'hornshadow': (82, 47, 51),
    'halo': (114, 36, 191), 'rim': (93, 49, 151), 'honey': (255, 165, 66),
    'ice': (71, 178, 255), 'blue': (66, 150, 243), 'berry': (201, 17, 76),
    'cherry': (255, 54, 46), 'rose': (255, 128, 166), 'moon': (238, 239, 255),
    'crater': (105, 111, 135), 'night': (49, 46, 63), 'flight': (59, 49, 96),
    'indigo': (43, 18, 100), 'plum': (70, 0, 154), 'amethyst': (75, 0, 179),
    'edge': (134, 64, 231),
}
COL = {name: np.array(rgb) / 255 for name, rgb in PALETTE.items()}
TEXEL = {'face': 1.85, 'wool': 1.06, 'horns': 1.34, 'halo': .84, 'clown': 2.25,
         'wing': 1.22, 'plate': 1.78, 'moon': 1.23, 'body': .91, 'arm': .95, 'leg': .76}

BONES = {
    **ARK_BONES,
    'head': ('neck', (0, 0, .94), (0, -.035, 1.36)),
    'crest1': ('head', (0, 0, 1.615), (0, 0, 1.70)),
    'crest2': ('crest1', (0, 0, 1.77), (0, 0, 1.92)),
    'clavL': ('chest', (.20, .0, .804), (.368, -.02, .748)),
    'armL': ('clavL', (.368, -.02, .748), (.527, -.046, .604)),
    'foreL': ('armL', (.527, -.046, .604), (.584, -.085, .508)),
    'handL': ('foreL', (.584, -.085, .508), (.63, -.135, .416)),
    # 翼の内端は胸に預け、尾の左右で羽先だけが大きく開閉する。
    'wingAL': ('hips', (.626, .371, .85), (.792, .413, .557)),
    'wingBL': ('wingAL', (.792, .413, .557), (.934, .408, .296)),
    'wing1L': ('wingBL', (.934, .408, .296), (1.033, .315, .153)),
}
BONE_R = {**ARK_RADII, 'wingA': .33, 'wingB': .272, 'wing1': .224}


def mix(c, color, t):
    if isinstance(color, str):
        color = COL[color]
    return c + (color - c) * np.clip(t, 0, 1)[:, None]


class Surface(Part):
    """根元からの距離と断面上の位置を、色を焼く際にも引けるようにする。"""
    def close_sections(self, sections, uv, *, feather=False):
        """断面を順に縫う。根元は一点、先端は角なら一点、翼なら縁に沿って閉じる。"""
        nr, n, _ = sections.shape
        ids = np.arange(nr*n).reshape(nr, n) - n + 1
        ids[0] = 0
        if feather:
            end = n//2 + 1
            ids[-1] = ids[-1, 0] + np.minimum(np.arange(n), n-np.arange(n))
            uv[-1, :, 2] = 0
        else:
            end = 1
            ids[-1] = ids[-1, 0]
        xyz = np.vstack([sections[0, :1], sections[1:-1].reshape(-1, 3), sections[-1, :end]])
        self.coords = np.vstack([uv[0, :1], uv[1:-1].reshape(-1, 3), uv[-1, :end]])
        self.tree = cKDTree(xyz)
        nxt = np.roll(ids, -1, axis=1)
        a, b = ids[:-1].ravel(), ids[1:].ravel()
        c, d = nxt[:-1].ravel(), nxt[1:].ravel()
        tri = np.vstack([np.c_[c, b, a][a != c], np.c_[d, b, c][b != d]])
        return xyz, tri

    def material_weights(self, P, names):
        dist, ids = self.tree.query(P, k=4)
        w = 1 / (dist + .00001)
        uv = np.einsum('ijk,ij->ki', self.coords[ids], w / w.sum(axis=1, keepdims=True))
        colors = np.zeros((len(P), len(names)))

        def tint(name, f):
            t = np.clip(f, 0, 1)
            colors[:] *= 1 - t[:, None]
            colors[:, names.index(name)] += t

        self.shade(tint, *uv)
        return colors


class Horns(Surface):
    """幅広の根元から前方に巻き、内側で尖る羊角。節は曲線に沿った断面で刻む。"""
    def __init__(self):
        super().__init__('horns', voxel=.004, tris=776, bone='head')

    def mesh(self, half=False):
        curve = spline([
            (.196, -.163, 1.376, .000), (.244, -.29, 1.417, .102),
            (.319, -.327, 1.429, .109), (.393, -.346, 1.413, .100),
            (.451, -.36, 1.364, .086), (.458, -.376, 1.30, .078),
            (.436, -.395, 1.249, .065), (.397, -.409, 1.229, .053),
            (.355, -.417, 1.234, .034), (.316, -.421, 1.262, .000),
        ], 22)
        axis = curve[:, :3]
        tang = np.gradient(axis, axis=0)
        tang /= np.linalg.norm(tang, axis=1, keepdims=True)
        rad = np.cross(tang, [0, -1, 0])
        rad /= np.linalg.norm(rad, axis=1, keepdims=True)
        front = np.cross(tang, rad)
        t = np.linspace(0, 1, len(axis))[:, None]
        a = np.arange(52) * (2 * np.pi / 52)
        rings = self.rings(t, np.cos(a))
        r = curve[:, 3:4] * (1 - .043 * ss(.31, .0, rings))
        xyz = axis[:, None] + r[..., None] * (rad[:, None]*np.cos(a)[:, None]
                                                + .95*front[:, None]*np.sin(a)[:, None])
        uv = np.stack(np.broadcast_arrays(t, np.cos(a), np.sin(a)), axis=-1)
        return self.close_sections(xyz, uv)

    @staticmethod
    def rings(t, u):
        return np.abs(np.sin(np.pi * (7.75*t + .11*u + .22)))

    def shade(self, tint, t, u, v):
        tint('horn', np.ones(len(t)))
        tint('hornlight', .58 * ss(.1, .74, -u) + .16 * ss(.3, .8, -v))
        tint('hornshadow', .82 * ss(.25, .74, u) + .39 * ss(.82, 1, t))
        d = self.rings(t, u)
        tint('hornshadow', .66 * ss(.23, .036, d))


class Wing(Surface):
    """一枚につながった丸い肩から、三房に分かれる風切羽。断面の両側で色を替える。"""
    def __init__(self):
        super().__init__('wing', voxel=.005, tris=1416)
        self.bones = ['chest', 'wingA', 'wingB', 'wing1']

    def mesh(self, half=False):
        # 各段の内縁と外縁、ふくらみ、奥行き。下端は別の曲線で羽先を回り込む。
        rows = spline([
            (.135, .238, .852, .135, .238, .852, .00, .00),
            (.184, .308, .806, .315, .367, 1.091, .028, .068),
            (.238, .346, .743, .426, .438, 1.143, .057, .105),
            (.27, .37, .656, .592, .468, 1.028, .078, .107),
            (.302, .385, .572, .744, .477, .864, .093, .105),
            (.32, .409, .473, .879, .453, .656, .092, .093),
            (.34, .43, .372, .96, .367, .464, .078, .078),
            (.345, .48, .25, 1.023, .288, .295, .048, .059),
            (.336, .562, .132, 1.096, .243, .142, .0, .0)
        ], 12)
        rows = np.vstack((rows[:1], rows[4:]))
        v = np.linspace(0, 1, len(rows))[:, None]
        a = np.arange(96) * (2*np.pi / 96)
        u, side = (1-np.cos(a))*.5, np.sin(a)
        # 羽端の折り返しへ向かって三つの丸い先端をなじませる。
        edge = spline([
            (.0, .329, .548, .192), (.066, .408, .593, .152), (.138, .494, .649, .115),
            (.21, .56, .675, .093), (.278, .619, .64, .118), (.32, .646, .57, .153),
            (.355, .67, .497, .207), (.413, .697, .461, .164), (.478, .744, .427, .137),
            (.565, .817, .394, .123), (.627, .86, .368, .136), (.7, .896, .35, .19),
            (.763, .939, .345, .154), (.846, .996, .333, .143), (.94, 1.06, .288, .153),
            (.987, 1.09, .259, .18), (1., 1.096, .243, .197),
        ], 18)
        tip = np.array([np.interp(u, edge[:, 0], c) for c in edge[:, 1:].T]).T
        xyz = rows[:, None, :3] * (1-u[:, None]) + rows[:, None, 3:6] * u[:, None]
        end = xyz[-1].copy()
        xyz += ss(.55, 1., v)[..., None] * (tip-end)
        fold = self.fold(u, v)
        xyz[:, :, 1] += rows[:, 6:7]*side**2 + rows[:, 7:]*side*(1 - .52*ss(.083, .0, fold))
        uv = np.stack(np.broadcast_arrays(u, v, side), axis=-1)
        return self.close_sections(xyz, uv, feather=True)

    @staticmethod
    def fold(u, v):
        gap = np.minimum(abs(u-.355+.044*(1-v)), abs(u-.70-.108*(1-v)))
        return gap + .50 * np.maximum(.57 - v, 0)

    def shade(self, tint, u, v, side):
        back = ss(-.24, .17, side)
        fold = self.fold(u, v)
        phase = v + .039 * np.sin(9*np.pi*u + .8) + .015*np.sin(21*np.pi*u) + .135*(u-.5)
        tint('night', np.ones(len(u)))
        tint('sole', .32 * ss(.48, .88, v))
        tint('violet', .65*ss(.241, .06, u)*ss(.57, .9, v))
        tint('ink', .45 * ss(.79, .97, v))
        tint('flight', back)
        tint('indigo', back*(.36*ss(.30, .55, v) + .59*ss(.55, .58, phase)))
        tint('plum', back*ss(.60, .85, phase))
        tint('amethyst', back*(.32*ss(.735, .769, phase) + .83*ss(.688, .954, v)))
        tint('edge', back*(.70*ss(.016, .002, abs(fold-.026))*ss(.55, .82, v)
                           + .48*ss(.979, .998, u)))
        tint('ink', .78*ss(.033, .004, fold)*ss(.45, .8, v))
        tint('indigo', .32*ss(.025, .0, 1-v))


class Halo:
    def bounds(self):
        return np.array([-.22, -.22, 1.58]), np.array([.22, .22, 1.80])

    def dist(self, x, y, z):
        return np.hypot((np.hypot(x, y)-.144)*.531, z-1.683-.32*y) - .023


def lock(p, path, normal=(0, -1, 0), k=.02, mirror=True):
    """羊毛の房。面に沿う幅と、面からの厚みを個別に絞る。"""
    for a, b in zip(path, path[1:]):
        p.add(Blade(a[:3], b[:3], a[3], b[3], a[4], b[4], normal), k=k, mirror=mirror)


def head():
    f = Part('face', voxel=.005, tris=1012, bone='head')
    f.add(Oval(-.088, 1.058, .391, .352, .21, .297), mat='purple')
    f.ball((0, -.397, 1.068), (.12, .08, .094), k=.043, mat='purple')
    f.ball((0, -.392, 1.155), (.084, .055, .086), k=.052, mat='purple')
    # 耳の二つの丸い先と、目尻の下にのぞく小さな頬毛。
    for x, y, z, r, a in [
        (.508, -.098, 1.166, (.159, .067, .052), -8),
        (.527, -.086, 1.112, (.152, .074, .068), 2),
        (.395, -.145, 1.017, (.061, .041, .031), -6),
        (.383, -.135, .982, (.052, .037, .028), 23)
    ]:
        f.ball((x, y, z), r, rot(0, a, 0), mirror=True, k=.022 if x > .5 else .011, mat='purple')
    f.ball((.358, -.08, 1.17), (.107, .105, .083), k=.035, mat='purple', mirror=True)

    h = Part('wool', voxel=.0062, tris=1600, bone='head', only=True)
    h.ball((0, .041, 1.295), (.484, .407, .336), k=.044)
    h.ball((0, .154, 1.131), (.512, .304, .273), k=.079)
    h.ball((0, -.177, 1.37), (.394, .215, .217), k=.066)
    # 額では細かく分けず、ひと束ずつ先だけ横に払う。
    lock(h, [(-.057, -.288, 1.433, .154, .106), (-.077, -.381, 1.328, .132, .096),
             (-.042, -.414, 1.253, .103, .072), (.006, -.439, 1.209, .066, .046),
             (.109, -.433, 1.179, .011, .008)], mirror=False, k=.027)
    lock(h, [(.04, -.352, 1.39, .11, .084), (.044, -.413, 1.296, .084, .072),
             (.077, -.449, 1.252, .058, .039), (.114, -.446, 1.203, .009, .008)],
         mirror=False, k=.013)
    lock(h, [(0, -.027, 1.531, .106, .106), (.127, -.04, 1.563, .059, .075),
             (.267, -.044, 1.603, .01, .013)], normal=(0, 0, 1), mirror=False, k=.019)
    lock(h, [(.115, -.311, 1.431, .116, .103), (.152, -.376, 1.319, .091, .083),
             (.171, -.393, 1.26, .059, .055), (.216, -.397, 1.221, .027, .031),
             (.265, -.382, 1.22, .007, .006)], k=.018)
    lock(h, [(.207, -.231, 1.433, .13, .107), (.252, -.291, 1.306, .096, .068),
             (.282, -.329, 1.277, .058, .041), (.357, -.332, 1.242, .009, .009)], k=.02)
    # 頬の白い房は、耳の後ろから襟の上へ外向きに流す。
    for z, length in [(1.046, .602), (.971, .561)]:
        lock(h, [(.363, .04, z+.074, .135, .14), (.475, -.025, z-.042, .099, .106),
                 (length, -.089, z-.108, .015, .01)], normal=(.5, -.866, 0), k=.019)
    for x, y, z, r, angle in [
        (.13, .369, 1.318, (.158, .115, .116), -22),
        (.332, .308, 1.278, (.136, .122, .134), 26),
        (.234, .372, 1.129, (.184, .122, .118), -14),
        (.411, .251, 1.096, (.122, .137, .118), 34)
    ]:
        h.ball((x, y, z), r, rot(0, angle, 0), k=.036, mirror=True)
    h.ball((-.022, .395, 1.162), (.15, .126, .143), k=.039)
    h.ball((.061, .411, 1.312), (.108, .076, .076), rot(0, -23, 0), k=.025)
    h.ball((-.23, .361, 1.253), (.097, .11, .078), rot(0, -14, 0), k=.036)
    h.ball((-.052, .355, 1.423), (.114, .067, .073), rot(0, -22, 0), k=.035)
    return f, h, Horns()


def torso():
    b = Part('body', voxel=.0065, tris=1152, only=True)
    b.bones = ['hips', 'spine', 'chest', 'neck']
    b.add(Oval(.012, .395, .441, .357, .233, .531))
    b.ball((0, .0, .703), (.411, .349, .268), k=.062)
    # 裾は連なった小さなカール。脇は大きな房でおなかを包む。
    for i, a in enumerate(np.linspace(-np.pi/2, np.pi/2, 10)):
        c, s = np.cos(a), np.sin(a)
        b.ball((.348*c, .004+.276*s, .246+.029*c+.013*np.sin(2.4*i)),
               (.106, .098, .094), k=.028, mirror=0 < i < 9)
    b.ball((.378, -.067, .376), (.097, .174, .195), rot(0, -9, 0), k=.051, mirror=True)
    lock(b, [(.305, -.186, .604, .108, .091), (.376, -.205, .396, .082, .066),
             (.412, -.166, .246, .034, .036)], k=.027)
    # 襟を三段に重ね、腹の面へかかる中央の房だけ低く垂らす。
    b.ball((0, -.28, .763), (.337, .129, .106), k=.042)
    b.ball((0, -.378, .739), (.197, .112, .113), k=.018)
    lock(b, [(.037, -.407, .751, .116, .065), (.018, -.435, .692, .105, .057),
             (-.03, -.471, .64, .049, .028), (-.092, -.461, .597, .007, .008)],
         k=.016, mirror=False)
    lock(b, [(.084, -.406, .711, .074, .061), (.051, -.446, .659, .048, .041),
             (-.009, -.46, .618, .009, .008)], k=.013, mirror=False)
    for x, y, z, r, a in [
        (.218, -.284, .794, (.142, .13, .116), -24),
        (.376, -.157, .818, (.149, .127, .108), 11),
        (.412, -.111, .691, (.144, .149, .087), -17),
        (.307, -.235, .663, (.077, .116, .085), 10),
        (.352, .132, .717, (.176, .143, .139), 16)
    ]:
        b.ball((x, y, z), r, rot(0, a, 0), k=.018, mirror=True)
    for z, x in [(.818, .574), (.759, .548), (.692, .512)]:
        lock(b, [(.39, -.102, z+.026, .069, .089), (x-.063, -.162, z-.012, .058, .072),
                 (x+.027, -.156, z-.022, .009, .008)], k=.016)

    p = Part('plate', voxel=.0055, tris=476, bone='hips', soft=.003)
    p.ball((0, -.311, .448), (.345, .127, .217), rot(-7, 0, 0), k=.002, mat='rim')
    p.ball((0, -.344, .459), (.333, .136, .202), rot(-7, 0, 0), k=.006)
    return b, p


def limbs():
    a = Part('arm', voxel=.0062, tris=524)
    a.bones = ['clav', 'arm', 'fore', 'hand']
    a.ball((.432, -.023, .648), (.232, .136, .127), rot(0, 36, 0), mirror=True)
    a.ball((.551, -.079, .494), (.15, .151, .183), rot(-14, 27, 0), k=.043, mirror=True)
    a.ball((.554, -.123, .463), (.145, .148, .126), rot(0, 19, 0), k=.049, mirror=True)
    l = Part('leg', voxel=.0065, tris=320)
    l.bones = ['thigh', 'shin', 'foot']
    l.ball((.242, .009, .202), (.115, .119, .165), k=.025, mirror=True)
    l.ball((.247, -.05, .10), (.119, .161, .10), k=.027, mirror=True)
    return a, l


def parts():
    ring = Part('halo', voxel=.0043, tris=288, bone='crest1')
    ring.add(Halo(), mat='halo')
    toy = Part('clown', voxel=.0031, tris=360, bone='crest2', only=True, soft=.0025)
    toy.ball((0, 0, 1.917), (.122, .112, .124))
    toy.ball((0, -.111, 1.932), (.032, .028, .033), k=.003, mat='berry')
    moon = Part('moon', voxel=.008, tris=844, bone='spine', only=True)
    moon.ball(MOON_CENTER, MOON_RADII, mat='moon')
    return [*head(), *torso(), *limbs(), ring, toy, moon, Wing()]


def sheets():
    return []


# 鼻先から左右の頬へつながる一枚の暗い面。顎側は緩い弧、目の上は深く丸い。
def mask_curve():
    pts = spline([
        (-.086, .877), (0, .867), (.139, .876), (.242, .897),
        (.313, .933), (.351, 1.000), (.354, 1.068),
        (.329, 1.152), (.274, 1.206), (.192, 1.223), (.131, 1.198),
        (.098, 1.146), (.087, 1.091), (.111, 1.044),
        (.102, 1.015), (.071, .996), (.0, .984), (-.076, .998)
    ], 14)
    x, z = pts[14:-14].T - np.array([[.23], [.952]])
    return np.arctan2(z, x), np.hypot(x, z)


MASK_ANGLE, MASK_RADIUS = mask_curve()


def stroke(x, z, a, b, r0, r1):
    dx, dz = b[0]-a[0], b[1]-a[1]
    t = np.clip(((x-a[0])*dx + (z-a[1])*dz) / (dx**2 + dz**2), 0, 1)
    return np.hypot(x-a[0]-dx*t, z-a[1]-dz*t) - r0 - t*(r1-r0)


def expression(x, z):
    dx, dz = x-.23, z-.952
    rim = np.hypot(dx, dz) - np.interp(np.arctan2(dz, dx), MASK_ANGLE, MASK_RADIUS)
    middle = np.maximum(.867+.48*x*x-z, z-.984-2.35*x*x)
    rim += ss(.125, .059, x)*(middle-rim)
    t = np.clip((x-.142)/.149, 0, 1)
    lid = np.hypot(x-.142-.149*t, z-1.107-.007*t**2+.004*np.sin(np.pi*t)) - .015
    lash = np.minimum(lid, stroke(x, z, (.241, 1.108), (.269, 1.079), .014, .008))
    nose = np.hypot(x/.035, (z-1.059-.7*x*x)/.0175)
    return rim, lash, nose


# 月面。経緯度の格子を避け、淡い大きな斑の間に小粒の窪みを散らす。
def moon_marks():
    spots = []
    rng = np.random.default_rng(19)
    for i in range(104):
        z = 1-2*(i+.5)/104 + rng.uniform(-.023, .023)
        z = np.clip(z, -.998, .998)
        a = i*2.399963 + rng.uniform(-.08, .08)
        d = np.sqrt(1-z*z)
        spots.append((np.sin(a)*d, np.cos(a)*d, z, rng.uniform(.082, .199)))
    s = np.array(spots)
    return cKDTree(s[:, :3]), s


MARK_TREE, MARKS = moon_marks()


def moon_field(p):
    unit = (p-MOON_CENTER)/MOON_RADII
    unit /= np.linalg.norm(unit, axis=1, keepdims=True)
    # 大小の窪みが寄り合うところは半径を基準に補間し、境界に段差を作らない。
    d, i = MARK_TREE.query(unit, k=3)
    r = MARKS[i, 3]
    dist = d/r
    height = (unit[:, 2:3]-MARKS[i, 2])/r
    rim = np.exp(-((dist-.61)/.34)**2)
    dome = ss(1.14, .13, dist)
    w = np.exp(-5*dist**2)
    w /= w.sum(axis=1, keepdims=True) + 1e-30
    return tuple(np.sum(w*field, axis=1) for field in (r, height, rim, dome))


def hoof_split(part, x, y, z):
    if part == 'leg':
        return np.abs(x-.27+.16*(z-.07)) + np.maximum(z-.101, 0) + ss(-.13, -.075, y)*.05
    return (np.abs(x-.615+.89*(z-.47)+1.24*(y+.206)**2)
            + np.maximum(z-.465, 0) + ss(-.14, -.08, y)*.05)


def displace(part, P, N):
    x, y, z = P.T
    if part == 'face':
        rim, lash, nose = expression(abs(x), z)
        return ss(-.168, -.236, y)*(.003*ss(.014, -.014, rim)
                + .004*ss(.01, -.012, lash) + .009*ss(1.12, .07, nose))
    if part in ('leg', 'arm'):
        return -.011*ss(.012, 0, hoof_split(part, abs(x), y, z))
    if part == 'moon':
        r, h, rim, dome = moon_field(P)
        return r * (.027*rim + .049*dome)
    return np.zeros(len(P))


def paint_face(c, x, y, z, n):
    rim, lash, nose = expression(x, z)
    front = ss(-.161, -.196, y)
    c = mix(c, 'violet', .72*ss(-.25, -.91, n[:, 2]))
    c = mix(c, 'ink', front*ss(.007, .001, rim))
    c = mix(c, 'mask', front*ss(.001, -.008, rim))
    c = mix(c, 'ink', ss(.918, .893, z-.56*x*x)*front*ss(.002, -.003, rim))
    c = mix(c, 'ink', ss(.004, .002, lash)*front*.52)
    c = mix(c, 'lash', ss(.003, -.003, lash)*front)
    c = mix(c, 'nose', ss(1.10, .90, nose)*front)
    return c


def paint_plate(c, x, y, z, n):
    # 目と口はいずれも端に向かって収束する三日月。
    white = ss(.58, .86, c[:, 1])
    c = mix(c, 'lilac', white * .72 * ss(-.29, -.61, n[:, 2]))
    c = mix(c, 'rim', ss(-.82, -.95, n[:, 2])*.3)
    u = (x-.203)/.089
    w = np.maximum(1-u*u, 0)
    eye = abs(z-(.486+.061*w+.004*u))-.0145*w**.62
    c = mix(c, 'honey', ss(.003, -.002, eye)*(abs(u)<1)*(y<-.323))
    u = x/.285
    w = np.maximum(1-u*u, 0)
    smile = abs(z-(.346+.085*u**2+.023*u**6))-.018*w**.56
    paint = ss(.003, -.002, smile)*(u<1)*(y<-.32)
    c = mix(c, 'ice', paint)
    c = mix(c, 'blue', paint*.69*ss(.47, .95, u))
    return c


def paint_toy(c, X, y, Z, n):
    x, z = abs(X), Z-1.928
    front = ss(-.012, -.038, y)
    red = ss(.52, .28, c[:, 1])
    c = mix(c, 'lilac', .79*ss(-.31, -.88, n[:, 2]))
    # 片目の上下に水色の菱形、反対には薄紫の頬紅。
    for a, b, r, color in [
        ((.04, .085), (.052, .044), .013, 'ice'),
        ((.077, .037), (.039, -.006), .013, 'blue'),
        ((-.077, .028), (-.045, -.006), .014, 'pearl'),
        ((-.077, -.036), (-.052, -.087), .023, 'ice'),
        ((.041, -.034), (.071, -.073), .013, 'purple'),
    ]:
        mark = stroke(X, z, a, b, r*.64, r)
        c = mix(c, color, .85*front*ss(.003, -.003, mark))
    u = (x-.052)/.026
    e = abs(z-(.051-.022*u*u+.008*u))-.0065
    c = mix(c, 'honey', front*ss(.003, -.002, e)*(abs(u)<1))
    u = x/.081
    smile = abs(z-(-.061+.035*u*u))-.013*(1-.56*u**2)
    c = mix(c, 'berry', front*ss(.004, -.003, smile)*(u<1))
    c = mix(c, 'cherry', front*ss(.001, -.004, smile)*ss(.92, .36, u))
    c = mix(c, 'berry', red)
    c = mix(c, 'rose', red*.94*ss(.014, .006, np.hypot(X+.011, z-.014)))
    return c


def fleece(c, part, p, n, noise):
    """毛束の下側に薄紫の返しを描く。後ろには丸い房の照りを重ねる。"""
    X, y, z = p.T
    x = abs(X)
    back = ss(-.05, .30, y)
    tufts = noise(p*[10, 10, 14])
    turn = -n[:, 2] + (tufts-.5)*(.09+.29*back)
    c = mix(c, 'pearl', (.15+.38*back)*ss(-.45, .43, turn) + .31*back)
    c = mix(c, 'lilac', (.86-.79*back)*ss(.075, .43, turn))
    c = mix(c, 'mauve', (.40-.30*back)*ss(.46, .86, turn))
    c = mix(c, 'crater', back*(.39*ss(.1, .72, turn)+.12*ss(.41, .29, tufts)))
    c = mix(c, 'skin', back*.72*ss(.57, .72, tufts)*ss(.28, -.04, turn))

    if part == 'wool':
        # つむじから両肩へ、小さな房が大きな房に被さる。
        for cx, cz, rx, rz, slope in [
            (-.31, 1.316, .113, .095, -.37), (-.19, 1.391, .106, .091, .22),
            (-.044, 1.365, .121, .091, .24), (.107, 1.401, .117, .080, -.18),
            (.26, 1.346, .135, .086, -.46), (.385, 1.263, .073, .085, -.59),
            (-.423, 1.196, .085, .086, .45), (-.262, 1.224, .124, .09, .08),
            (-.101, 1.238, .103, .099, .36), (.049, 1.269, .114, .088, .33),
            (.205, 1.226, .131, .088, -.32), (.343, 1.164, .106, .094, -.08),
        ]:
            u = (X-cx)/rx
            v = (z-cz-(X-cx)*slope)/rz
            d = np.hypot(u, v)
            edge = back*ss(1.15, .82, d)
            c = mix(c, 'crater', .43*edge*ss(-.36, -.83, v))
            c = mix(c, 'skin', .90*edge*ss(.70, .48, np.hypot(u+.053, 1.35*(v-.195))))
        c = mix(c, 'crater', .58*back*ss(1.19, 1.045, z+.071*x))
        front = ss(-.23, -.32, y)
        for a, b, r, arch in [
            ((-.18, 1.307), (-.142, 1.218), .006, -.008),
            ((-.096, 1.267), (.038, 1.187), .008, -.022),
            ((-.018, 1.262), (.083, 1.201), .011, -.014),
            ((.108, 1.201), (.107, 1.33), .0065, -.009),
            ((.121, 1.291), (.222, 1.216), .009, -.019),
            ((.204, 1.319), (.31, 1.251), .007, -.017),
        ]:
            c = mix(c, 'mauve', .55*front*shaving(X, z, a, b, r, arch))
        c = mix(c, 'lilac', .68*ss(.0, -.12, y)*ss(.41, .5, x)*ss(1.03, 1.09, z))
    else:
        front = ss(-.19, -.33, y)
        c = mix(c, 'lilac', .68*front*ss(.805, .868, z-.28*x*x))
        c = mix(c, 'mauve', .48*front*shaving(x, z, (.181, .757), (.141, .664), .009, -.014))
        c = mix(c, 'mauve', .43*front*shaving(X, z, (.021, .686), (-.081, .623), .011, .006))
        c = mix(c, 'lilac', .44*front*ss(.252, .186, z-.022*np.cos(53*x)))
    return c


def paint(part, P, N, C, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    nz = N[:, 2]
    if part == 'face':
        return paint_face(C, x, y, z, N)
    if part == 'plate':
        return paint_plate(C, x, y, z, N)
    if part == 'clown':
        return paint_toy(C, P[:, 0], y, z, N)
    if part in ('body', 'wool'):
        return fleece(C, part, P, N, noise)
    if part in ('leg', 'arm'):
        C[:] = COL['hoof']
        if part == 'leg':
            # 蹄の上を覆う裾。しゃがんだときは足首と一緒に収まる。
            h = z+.017*np.cos(44*x+11*y)
            C = mix(C, 'lilac', ss(.102, .131, h))
            C = mix(C, 'skin', ss(.134, .165, h))
        if part == 'arm':
            t = .79*(x-.493)-.609*(z-.589)
            C = mix(C, 'purple', ss(.007, .0, t))
            C = mix(C, 'violet', .79*ss(.009, .003, abs(t)))
        C = mix(C, 'sole', (.79*ss(-.57, -.90, nz)+.55*ss(.04, .165, y))*(ss(.17, .11, z) if part == 'leg' else 1))
        C = mix(C, 'ink', ss(.009, .003, hoof_split(part, x, y, z)))
    if part == 'moon':
        r, h, rim, dome = moon_field(P)
        # 大きな球の陰と小さな斑の照り返しを分け、丸みが一続きに読めるようにする。
        a = (z-MOON_CENTER[2])/MOON_RADII[2] + .08*(noise(P*6)-.5)
        lit = ss(.04, .51, a)
        C = mix(C, 'pearl', .67*ss(.75, .16, a))
        C = mix(C, 'crater', .18*ss(.30, .13, a)+.47*ss(.14, -.13, a)+.31*ss(.04, -.48, a))
        C = mix(C, 'skin', .91*ss(.53, .84, a)+.49*ss(.74, .97, x/MOON_RADII[0]))
        C = mix(C, 'crater', .21*dome + .43*rim*ss(.035, -.38, h))
        C = mix(C, 'skin', ((.54+.16*lit)*rim+.30*dome)*ss(.061, .35, h))
        C = mix(C, 'pearl', .22*dome*lit)
        C = mix(C, 'moon', .55*ss(.97, .68, r/.195)*ss(.54, .86, a)*dome)
    if part == 'halo':
        C = mix(C, 'violet', .64*ss(.15, .11, np.hypot(x, y))+.39*ss(.06, -.64, nz))
        C = mix(C, 'purple', .18*ss(.45, .89, nz))
    if part == 'horns':
        C = mix(C, 'hornshadow', .55*ss(-.29, -.77, nz))
    return C


def detail(part, HP, HN, Scales, noise):
    def finish(q):
        n = len(q)
        if part in ('wool', 'body'):
            tuft = noise(q*[10, 10, 14])
            depth = (.003+.009*ss(.0, .33, q[:, 1])) * tuft + .00055*noise(q*52)
            return depth, np.ones(n), .45+.115*tuft, np.full(n, .85)
        if part == 'moon':
            r, h, rim, dome = moon_field(q)
            return .0014*rim+.0006*dome, np.ones(n), np.full(n, .5), np.full(n, .84)
        rough = {'clown': .54, 'halo': .64, 'horns': .78}.get(part, .87)
        return np.zeros(n), np.ones(n), np.full(n, .5), np.full(n, rough)
    return finish
