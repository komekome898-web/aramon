"""fire。正面の三つの稜と幅の広い腹板、背面の山形の節を持つ竜。"""
import numpy as np
from scipy.spatial import ConvexHull
from sculpt import Part, rot, smoothstep as ss

NAME = 'fire'
MOTION = 'biped_wing'
CRISP = True
EXTRA = {'glow': .61, 'dim': .45, 'bound': 1.95}
SHADE = (.85, .72, .77)
PALETTE = {
    'skin': (133, 27, 38), 'dark': (88, 20, 32), 'horn': (132, 26, 37),
    'back': (224, 72, 67), 'belly': (255, 196, 131), 'chin': (255, 228, 165),
    'claw': (255, 218, 205), 'gold': (252, 160, 43), 'lip': (67, 5, 18),
    'mouth': (74, 9, 29), 'tongue': (202, 45, 68), 'black': (22, 3, 10),
    'eye': (255, 249, 213), 'wing_out': (224, 76, 75), 'wing_in': (255, 172, 97),
}

# 原点は足裏の中央。正面は -Y、左半身は +X。ポーズを付ける前の座標で統一。
BONES = {
    'hips':   (None,    (0, .06, .82), (0, .02, 1.0)),
    'spine':  ('hips',  (0, .02, 1.0), (0, .0, 1.2)),
    'chest':  ('spine', (0, .0, 1.2), (0, .0, 1.46)),
    'neck':   ('chest', (0, .0, 1.48), (0, -.10, 1.66)),
    'head':   ('neck',  (0, -.114, 1.715), (0, -.46, 1.78)),
    'jaw':    ('head',  (0, -.218, 1.692), (0, -.47, 1.66)),
    # 尾の太い根元は腰と一緒に動かし、細くなるところから振る。
    'tail1':  ('hips',  (0, .560, .590), (.022, .697, .446)),
    'tail2':  ('tail1', (.022, .697, .446), (.067, .920, .32)),
    'tail3':  ('tail2', (.067, .920, .32), (.14, 1.137, .266)),
    'tail4':  ('tail3', (.14, 1.137, .266), (.317, 1.339, .26)),
    'tail5':  ('tail4', (.317, 1.339, .26), (.525, 1.441, .340)),
    'thighL': ('hips',  (.205, .025, .805), (.384, -.11, .48)),
    'shinL':  ('thighL', (.384, -.11, .48), (.438, .053, .16)),
    'footL':  ('shinL', (.438, .053, .16), (.453, .103, .060)),
    'toeL':   ('footL', (.453, .103, .060), (.516, -.35, .044)),
    'clavL':  ('chest', (.10, .02, 1.36), (.276, -.033, 1.391)),
    'armL':   ('clavL', (.276, -.033, 1.391), (.392, .112, 1.061)),
    'foreL':  ('armL',  (.392, .112, 1.061), (.441, .046, .987)),
    'handL':  ('foreL', (.441, .046, .987), (.458, -.001, .877)),
    # 羽ばたきで翼端が尾を巻き込まないよう、回転軸は膜の中央寄り。
    'wingAL': ('chest', (.613, .388, 1.056), (.668, .360, 1.329)),
    'wingBL': ('wingAL', (.668, .360, 1.329), (.830, .581, 1.779)),
    'wing1L': ('wingBL', (.821, .427, 1.119), (1.296, .465, .694)),
    'wing2L': ('wingBL', (.922, .609, 1.236), (1.018, .689, .783)),
    'wing3L': ('wingBL', (.796, .613, 1.294), (.675, .68, .963)),
}

# 火竜を素体にするスキンもこの拡大率と骨変換を参照する。
HEAD = ((0, -.114, 1.715), 1.)
BONE_XF = {'head': HEAD, 'jaw': HEAD}

BONE_R = {
    'hips': .195, 'spine': .20, 'chest': .215, 'neck': .148, 'head': .152, 'jaw': .065,
    'tail1': .142, 'tail2': .14, 'tail3': .116, 'tail4': .083, 'tail5': .065,
    'thigh': .172, 'shin': .103, 'foot': .089, 'toe': .096, 'clav': .118,
    'arm': .092, 'fore': .079, 'hand': .102,
    'wingA': .086, 'wingB': .105, 'wing1': .160, 'wing2': .138, 'wing3': .132,
}


class Ridge:
    """頂点から作った凸形状の稜線に丸みをつける。額やあごの平面を残すための彫刻刀。"""
    def __init__(self, points, radius=.006, symmetric=False):
        p = np.array(points, float)
        if symmetric:
            p = np.vstack([p, p * [-1, 1, 1]])
        self.radius = radius
        self.lo, self.hi = p.min(0) - radius, p.max(0) + radius
        self.planes = np.unique(ConvexHull(p).equations.round(8), axis=0)

    def bounds(self):
        return self.lo, self.hi

    def dist(self, x, y, z):
        d = -np.inf
        for a, b, c, e in self.planes:
            # 面を丸く交差させ、軽量化しても角の先や口先の稜が消えないようにする。
            q = a * x + b * y + c * z + e
            d = np.maximum(d, q) + np.maximum(.012 - np.abs(q - d), 0) ** 2 / .048
        return d - self.radius


# 足先と手の指。指本体と爪で付け根を共有する。
TOES = (  # x, y, 開き、爪の大きさ
    (.399, -.260, -.009, 1.03), (.481, -.278, .013, 1.01),
    (.558, -.258, .031, .94), (.626, -.219, .052, .80),
)
DIGITS = (  # x, y, z, 内への曲がり、長さ
    (.397, .078, .931, -.009, .99), (.461, -.048, .877, -.015, 1.06),
    (.529, -.039, .874, -.007, .97), (.565, .026, .898, .004, .74),
)
LEG = ['thigh', 'shin', 'foot', 'toe']
ARM = ['clav', 'arm', 'fore', 'hand']
TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5']


def body_parts():
    b = Part('body', voxel=.0075, tris=2020)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'tail1'] + LEG
    # のど・胸・下腹。腹板を載せる前面を広く、肩から腰へは徐々に絞る。
    b.ball((0, .048, .769), (.234, .202, .221), k=.054)
    b.ball((0, -.045, .809), (.194, .157, .252), k=.049)
    b.ball((0, -.014, 1.017), (.209, .186, .269), k=.070)
    b.ball((0, .021, 1.229), (.253, .211, .255), k=.073)
    b.box((0, -.086, 1.248), (.200, .111, .151), round=.089, k=.047)
    b.ball((.129, .110, 1.312), (.120, .124, .157), rot(0, 21, 0), k=.036, mirror=True)
    b.cone((.057, .060, 1.465), (.226, .04, 1.36), .105, .083, k=.05, mirror=True)
    b.chain([(0, .025, 1.35, .172), (0, .010, 1.47, .155),
             (0, -.036, 1.597, .138), (0, -.126, 1.740, .131)], n=4, k=.037)
    b.cone((.073, -.10, 1.411), (.051, -.163, 1.690), .066, .056, k=.045, mirror=True)
    # 腿の外側と膝の斜めの面。膝裏からすねへは一段細くなる。
    b.ball((.288, .000, .690), (.165, .171, .243), rot(22, -26, 0), k=.056, mirror=True)
    b.cone((.240, .023, .773), (.385, -.094, .492), .164, .142, k=.036, mirror=True)
    b.ball((.348, -.081, .648), (.153, .156, .218), rot(22, -27, 0), k=.035, mirror=True)
    b.ball((.322, -.172, .627), (.091, .071, .171), rot(21, -23, -8), k=.025, mirror=True)
    b.box((.395, -.117, .482), (.123, .122, .093), rot(23, -17, 0), round=.066, k=.029, mirror=True)
    b.cone((.391, -.103, .461), (.441, .051, .166), .109, .086, k=.035, mirror=True)
    b.ball((.413, .015, .333), (.095, .076, .138), rot(-29, -9, 0), k=.026, mirror=True)
    b.cone((.441, .048, .173), (.478, -.143, .099), .088, .091, k=.028, mirror=True)
    b.ball((.441, .067, .091), (.086, .091, .090), k=.021, mirror=True)
    b.ball((.505, -.147, .086), (.146, .151, .074), rot(0, 0, 15), k=.032, mirror=True)
    for x, y, dx, s in TOES:
        b.cone((.503 + (x - .51) * .71, -.132, .086), (x, y, .057), .058, .049 * s, k=.014, mirror=True)
    # 手首から先に脚の骨が混ざらないよう、肩から別の皮で作る。
    a = Part('arms', voxel=.0054, tris=902)
    a.bones = ['chest'] + ARM
    a.ball((.248, -.001, 1.370), (.147, .125, .101), rot(0, 21, -3), k=.023, mirror=True)
    a.cone((.270, .017, 1.337), (.378, .067, 1.139), .105, .077, k=.028, mirror=True)
    a.ball((.333, -.029, 1.246), (.095, .081, .135), rot(21, -28, 0), k=.025, mirror=True)
    a.ball((.332, .058, 1.250), (.084, .072, .134), rot(9, -26, 0), k=.024, mirror=True)
    a.cone((.378, .067, 1.139), (.453, .039, .985), .082, .074, k=.024, mirror=True)
    a.ball((.424, .061, 1.061), (.104, .104, .121), rot(-11, -18, 0), k=.029, mirror=True)
    a.ball((.465, .044, .956), (.100, .085, .073), rot(-25, 3, 0), k=.023, mirror=True)
    for x, y, z, dx, s in DIGITS:
        a.cone((.465 + (x - .465) * .70, .027, .950), (x, y, z), .044, .034 * s, k=.013, mirror=True)
    return [b, a]


def claw_parts():
    f = Part('claws_foot', voxel=.0038, tris=460)
    f.bones = LEG
    for x, y, dx, s in TOES:
        f.chain([(x, y + .013, .059, .033 * s),
                 (x + dx * .25, y - .037, .061, .036 * s),
                 (x + dx * .72, y - .084 * s, .042, .026 * s),
                 (x + dx, y - .115 * s, .027, .004)], n=3, k=.003, mat='claw', mirror=True)
    # 後脚の小さい白い爪
    h = Part('spur', voxel=.004, tris=84)
    h.bones = LEG
    h.cone((.411, .045, .386), (.42, .161, .358), .049, .010, k=.004, mirror=True, mat='claw')
    c = Part('claws_hand', voxel=.0032, tris=456)
    c.bones = ['chest'] + ARM
    for x, y, z, dx, s in DIGITS:
        c.chain([(x, y, z + .016, .024 * s),
                 (x + .12 * dx, y - .016, z - .013, .033 * s),
                 (x + .64 * dx, y - .022, z - .053 * s, .026 * s),
                 (x + dx, y + .001, z - .097 * s, .003)], n=3, k=.003, mat='claw', mirror=True)
    return [f, h, c]


# 頬びれの軟骨。上下の膜と同じ曲線を使う。
FINS = (
    [(.143, -.168, 1.817), (.214, -.130, 1.865), (.329, -.045, 1.925)],
    [(.151, -.186, 1.812), (.230, -.134, 1.821), (.322, -.059, 1.818)],
    [(.153, -.173, 1.762), (.206, -.122, 1.747), (.276, -.055, 1.742)],
)


def head_parts():
    h = Part('head', voxel=.0035, tris=1300, bone='head')
    # 口先までひと続きの楔形。目の載る左右の面は目頭から目尻へ奥行きを付ける。
    h.add(Ridge([
        (.040, -.490, 1.673), (.063, -.467, 1.689), (.044, -.481, 1.718),
        (0, -.459, 1.751), (.083, -.404, 1.699), (.096, -.355, 1.752),
        (.066, -.381, 1.809), (.110, -.337, 1.796), (.158, -.289, 1.879),
        (.158, -.287, 1.801), (.185, -.240, 1.796), (.175, -.212, 1.743),
        (.114, -.336, 1.718), (.166, -.137, 1.726), (.184, -.144, 1.844),
        (.141, -.099, 1.946), (.080, -.201, 1.994), (0, -.298, 1.971),
        (.072, -.332, 1.910), (0, -.390, 1.867),
        (.112, .009, 1.900), (0, .052, 1.818), (.086, .007, 1.752),
    ], .006, True))
    # 眉から横へ伸びる稜。こめかみから後ろへ引き、横顔にも厚さを持たせる。
    h.add(Ridge([
        (.044, -.347, 1.848), (.066, -.382, 1.811), (.079, -.377, 1.842),
        (.135, -.326, 1.902), (.196, -.237, 1.944), (.235, -.139, 1.980),
        (.057, -.219, 1.992), (.120, -.099, 2.000), (.346, .065, 2.046),
        (.186, -.032, 1.877), (.113, -.127, 1.821), (.123, -.026, 1.929),
    ], .004), k=.012, mat='horn', mirror=True)
    h.add(Ridge([
        (0, -.291, 1.922), (.098, -.205, 1.963), (.087, -.126, 2.027),
        (0, -.032, 2.181), (0, .065, 1.933), (.082, -.017, 1.911),
        (0, -.052, 1.866),
    ], .004, True), k=.025, mat='horn')
    h.ball((.164, -.175, 1.799), (.045, .079, .097), rot(18, -9, -15), k=.016, mirror=True)
    # 鼻先の切り返し。下端に短い平らな面を残す。
    h.box((0, -.472, 1.698), (.059, .029, .035), round=.016, k=.011)
    for path, r in zip(FINS, (.040, .024, .032)):
        h.chain([(*p, s) for p, s in zip(path, (r, r * .56, .002))], n=4, k=.008, mirror=True)

    # 下あごは口角から回転。閉じたときに牙が輪郭から出ない深さで口腔をくり抜く。
    j = Part('jaw', voxel=.00395, tris=308, bone='jaw')
    j.add(Ridge([
        (.052, -.473, 1.668), (.050, -.464, 1.644), (.073, -.428, 1.648),
        (.113, -.332, 1.704), (.166, -.189, 1.730), (.150, -.126, 1.730),
        (.145, -.165, 1.693), (.111, -.254, 1.661), (.077, -.351, 1.638),
        (.073, -.128, 1.655), (0, -.290, 1.630),
    ], .007, True), mat='chin')
    j.ball((0, -.333, 1.701), (.09, .136, .040), rot(10, 0, 0), k=.005, cut=True)
    j.ball((0, -.343, 1.669), (.064, .106, .019), rot(8, 0, 0), k=.009, mat='tongue')
    t = Part('teeth', voxel=.0028, tris=120, bone='head')
    for x, y, z, size in ((.045, -.435, 1.698, 1.12), (.074, -.380, 1.704, .76),
                          (.098, -.330, 1.718, .71)):
        t.cone((x, y, z), (x * .95, y + .008, z - .041 * size), .014 * size, .002, k=.002, mat='claw', mirror=True)
    return [h, j, t]


# 上から見ても後ろから見ても緩く弧を描く尾。先の三叉も最後の節と同じ方向にそろえる。
TAIL_PATH = [
    (0, .119, .785, .164), (0, .304, .718, .141), (.008, .500, .565, .130),
    (.025, .680, .451, .120), (.084, .980, .296, .098), (.240, 1.257, .261, .076),
    (.390, 1.389, .275, .057), (.526, 1.450, .342, .037), (.626, 1.474, .458, .015),
]


def tail_parts():
    t = Part('tail', voxel=.007, tris=618, only=True)
    t.bones = ['hips', 'spine'] + TAIL
    t.chain(TAIL_PATH, n=5, k=.014, mat='back')
    g = Part('tailblade', voxel=.004, tris=212, bone='tail5', only=True)
    for a, b, c, r in (
        ((.569, 1.460, .385), (.622, 1.499, .479), (.687, 1.572, .666), .024),
        ((.446, 1.401, .294), (.557, 1.385, .356), (.739, 1.344, .456), .023),
        ((.446, 1.421, .294), (.558, 1.524, .351), (.697, 1.657, .442), .023),
    ):
        g.chain([(*a, r * .71), (*b, r), (*c, .002)], n=4, k=.006, mat='gold')
    return [t, g]


# 指の根元を手首の中で少しずつずらし、翼膜が一点につぶれないようにする。
WRIST = (.830, .581, 1.779)
ROOT = [(.809, .583, 1.763), (.651, .610, 1.557), (.494, .531, 1.454),
        (.286, .339, 1.396), (.138, .158, 1.372)]
FINGERS = [
    [(.851, .576, 1.767), (.968, .595, 1.470), (1.223, .549, 1.138), (1.449, .433, .848)],
    [(.840, .578, 1.766), (.923, .605, 1.425), (1.145, .567, 1.072), (1.347, .466, .749)],
    [(.830, .580, 1.765), (.853, .612, 1.397), (1.013, .540, .974), (1.116, .436, .534)],
    [(.819, .582, 1.764), (.810, .625, 1.425), (.925, .657, 1.107), (1.018, .689, .783)],
    [ROOT[0], (.783, .675, 1.436), (.773, .701, 1.215), (.675, .68, .963)],
]
WING = ['chest', 'wingA', 'wingB', 'wing1', 'wing2', 'wing3']


def wing_parts():
    w = Part('wingbone', voxel=.00555, tris=930)
    w.bones = WING
    w.chain([(*p, r) for p, r in zip([WRIST] + ROOT[1:], (.054, .048, .050, .063, .070))],
            n=4, k=.013, mirror=True)
    for line, r in zip(FINGERS, (.033, .017, .030, .021, .018)):
        w.chain([(*p, s) for p, s in zip(line, (r * 1.2, r, r * .66, .004))], n=4, k=.008, mirror=True)
    c = Part('wingclaw', voxel=.0036, tris=120)
    c.bones = WING
    c.chain([(.833, .543, 1.775, .039), (.806, .547, 1.840, .033), (.759, .573, 1.940, .003)],
            n=4, k=.007, mat='claw', mirror=True)
    return [w, c]


def parts():
    return body_parts() + head_parts() + claw_parts() + tail_parts() + wing_parts()


def sheets():
    wing = dict(mirror=True, out='wing_out', inn='wing_in', facing=(0, 1, 0), bones=WING)
    fin = dict(mirror=True, out='dark', inn='wing_in', facing=(0, 1, 0), bone='head')
    base = [ROOT[-1], (.149, .178, 1.330), (.146, .184, 1.273)]
    webs = []
    # 隣の膜と同じ数の区間で指をたどり、曲げた時の境目を合わせる。
    for i, (scallop, sag, res) in enumerate((
            (.103, .013, (5, 6)), (.103, .013, (5, 6)), (.209, .024, (6, 6)),
            (.154, .027, (6, 6)), (.278, .031, (7, 6)))):
        last = i == len(FINGERS) - 1
        webs.append(dict(name=f'web{i + 1}', a=FINGERS[i], b=base if last else FINGERS[i + 1],
                         top=ROOT if last else None, scallop=scallop, sag=sag, res=res, **wing))
    for i in range(2):
        webs.append(dict(name=f'fin{i + 1}', a=FINS[i], b=FINS[i + 1], top=None,
                         scallop=.18, sag=.009, res=(5, 4), **fin))
    return webs


# 彩色。腹側はクリーム色の大きな横板、背側は中央が高い山形。
def _mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def _rgb(r, g, b):
    return np.array([r, g, b]) / 255.


def _belly(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    w = np.interp(z, [.53, .615, .84, 1.00, 1.175, 1.325, 1.465, 1.59, 1.737],
                  [.095, .155, .165, .16, .188, .205, .153, .113, .095])
    front = ss(.04, -.023, y + .08 * ss(1.45, 1.64, z)) * ss(.522, .565, z)
    mask = front * ss(w + .004, w - .003, x)
    h = z - (.018 + .037 * ss(1.04, 1.35, z)) * (x / .20) ** 2
    row = np.interp(h, [.49, .634, .767, .855, .991, 1.155, 1.328, 1.457, 1.57, 1.67, 1.78], np.arange(11))
    return mask, row % 1, x - w


def belly_mask(P, N):
    return _belly(P)[0]


def _back(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    w = ss(.063, .173, y) * ss(.25, .147, x) * ss(.63, .91, z)
    v = (z + .85 * np.minimum(x, .119) - .42 * np.maximum(0, x - .119) - .79) / .174
    return w, v % 1


def _tail(P):
    x, y, z = P.T
    q = np.array(TAIL_PATH)
    u = y + .66 * x
    s = q[:, 1] + .66 * q[:, 0]
    h = np.interp(u, s, q[:, 2])
    r = np.interp(u, s, q[:, 3])
    t = np.abs(x - np.interp(u, s, q[:, 0])) / r
    under = ss(-.47, -.61, (z - h) / r)
    row = np.interp(u, [.12, .51, 1.02, 1.42, 1.75, 1.91], [0, 2, 5.5, 9, 12.6, 15.2]) - .38 * t
    return under, row % 1


def _groove(f):
    return ss(.068, .005, np.minimum(f, 1 - f))


def displace(part, P, N):
    if part == 'body':
        m, f, _ = _belly(P)
        back, row = _back(P)
        return (m * (.006 + .006 * (1 - f) - .007 * _groove(f)) +
                back * (.013 * (1 - row) - .008 * _groove(row)))
    if part == 'tail':
        _, f = _tail(P)
        return (.008 * (1 - f) - .004 * _groove(f)) * ss(1.54, 1.1, P[:, 1])
    return np.zeros(len(P))


def _hide(P, N, C, arms):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    edge = ss(.35, -.24, nz + .24 * nx - .21 * ny)
    c = _mix(C, _rgb(88, 22, 33), .60 * edge)
    c = _mix(c, _rgb(157, 31, 42), .78 * ss(.44, .56, nz - .48 * ny))
    c = _mix(c, _rgb(199, 44, 45), .48 * ss(.958, .989, -.47 * nx - .52 * ny + .71 * nz))
    # 肩甲骨まわりと腿裏は暗い紅、上向きの面を朱色に。
    back = ss(.04, .174, y) * ss(-.25, .42, ny)
    c = _mix(c, _rgb(94, 26, 33), .84 * back)
    c = _mix(c, _rgb(216, 59, 58), .80 * ss(.10, .45, nz) * back)
    facet = ss(-.18, .17, nx + .52 * nz) * ss(.94, .72, nx + .64 * nz)
    c = _mix(c, _rgb(199, 53, 49), .53 * facet * back * ss(.38, .67, z))
    if arms:
        seam = np.abs(z - 1.154 - .44 * (x - .387))
        c = _mix(c, _rgb(84, 10, 28), .62 * ss(.014, .005, seam))
        # 三角筋、力こぶ、前腕の順に、面の向きに合わせて光の幅を変える。
        light = -.27 * nx - .83 * ny + .49 * nz
        c = _mix(c, _rgb(182, 29, 41), .43 * ss(.62, .73, light))
        edge = ss(1.31, 1.34, z) * ss(1.43, 1.405, z)
        c = _mix(c, _rgb(109, 12, 32), .51 * edge * ss(.07, -.06, nz))
        shine = ss(.958, .984, light) * ss(.936, .970, z)
        c = _mix(c, _rgb(229, 52, 44), .71 * shine)
        forearm = ss(1.157, 1.136, z) * ss(.954, 1.02, z)
        glint = ss(.929, .977, -.33 * nx - .48 * ny + .81 * nz)
        return _mix(c, _rgb(238, 62, 52), .71 * glint * forearm)
    ankle = ss(.418, .314, z) * ss(.098, .169, z)
    c = _mix(c, _rgb(85, 22, 33), .80 * ankle)
    # 腿には前上方へ流れる筋肉の面を残し、膝下の濃い赤と分ける。
    thigh = ss(.19, .29, x) * ss(.46, .58, z) * ss(.902, .79, z)
    crest = .57 + .78 * (x - .301)
    light = ss(crest, crest + .019, z) * ss(.13, -.18, ny)
    c = _mix(c, _rgb(170, 31, 43), .77 * thigh * light)
    c = _mix(c, _rgb(99, 19, 33), .36 * thigh * (1 - light))
    m, f, border = _belly(P)
    b = _mix(_rgb(246, 125, 75), _rgb(255, 175, 88), ss(.61, 1.26, z))
    b = _mix(b, _rgb(255, 205, 113), .91 * ss(1.12, 1.41, z))
    b = _mix(b, _rgb(255, 209, 118), .47 * ss(.65, .73, f))
    chest = ss(1.21, 1.226, z - .44 * x)
    b = _mix(b, _rgb(255, 225, 143), .82 * chest)
    fold = .038 * (x / .19) ** 1.5
    crease = ss(.009, .003, np.abs(z - fold - 1.317)) * ss(.018, .092, x)
    b = _mix(b, _rgb(207, 105, 73), .70 * crease)
    b = _mix(b, _rgb(198, 102, 70), .58 * _groove(f))
    b = _mix(b, _rgb(248, 164, 108), .38 * ss(-.065, 0, border))
    c = _mix(c, _rgb(83, 4, 20), .72 * ss(.010, .003, np.abs(border)) * ss(-.007, -.074, y) * ss(.60, .74, z))
    c = _mix(c, b, m)
    b, v = _back(P)
    red = _mix(_rgb(112, 22, 30), _rgb(231, 80, 71), ss(1.39, .883, z))
    red = _mix(red, _rgb(250, 98, 81), .28 * ss(.72, .85, v))
    return _mix(c, _mix(red, _rgb(70, 12, 18), .86 * _groove(v)), b)


def _face(P, N, C):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    c = _mix(C, _rgb(84, 19, 31), .64 * ss(.18, -.20, nz - .43 * ny))
    c = _mix(c, _rgb(148, 28, 40), .87 * ss(.53, .66, nz - .21 * ny))
    c = _mix(c, _rgb(97, 22, 32), .82 * ss(.170, .195, x) * ss(1.927, 1.89, z))
    c = _mix(c, _rgb(232, 50, 48), .61 * ss(.034, .028, x + .41 * np.abs(z - 1.938)) * ss(-.14, -.30, y))
    light = ss(1.993, 2.000, z - .29 * (x - .2)) * ss(1.948, 1.955, z) * ss(.0, -.065, y)
    c = _mix(c, _rgb(180, 34, 44), .93 * light)
    # 両目をこめかみに沿う座標で描く。白目の下辺だけ丸く、上まぶたは直線に近く。
    u = (x + y + .310) / .165
    t = np.clip(u, 0, 1)
    top = 1.808 + .080 * t
    bottom = 1.808 + .080 * t ** 4.5 - .006 * np.sin(np.pi * t)
    mask = ss(.028, .001, np.abs(u - t)) * ss(.398, .433, x - y)
    outer = mask * ss(-.003, .000, top + .007 - z) * ss(-.003, .000, z - bottom + .004)
    c = _mix(c, _rgb(33, 2, 10), outer)
    inner = ss(.000, .004, z - bottom) * ss(.004, .008, top - z)
    eye = _mix(_rgb(255, 247, 212), _rgb(255, 197, 101), .42 * ss(1.842, 1.812, z))
    iris = np.hypot((u - .506) / .154, (z - 1.852) / .031)
    eye = _mix(eye, _rgb(31, 0, 10), ss(1.08, .97, iris))
    eye = _mix(eye, _rgb(225, 41, 31), ss(.91, .74, iris) * ss(1.859, 1.829, z))
    eye = _mix(eye, _rgb(12, 1, 6), ss(.056, .034, np.abs(u - .484)) * ss(1.831, 1.841, z))
    return _mix(c, eye, outer * inner)


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('body', 'arms'):
        return _hide(P, N, C, part == 'arms')
    if part == 'head':
        c = _face(P, N, C)
        nostril = np.hypot((x - .033) / .013, (z - 1.717 - .78 * (x - .033)) / .0042)
        c = _mix(c, _rgb(55, 3, 11), ss(1.30, .76, nostril) * ss(-.418, -.460, y))
        line = 1.665 + .226 * (y + .49)
        return _mix(c, _rgb(74, 4, 17), ss(.013, .004, z - line) * ss(-.114, -.187, y))
    if part == 'jaw':
        inside = ss(-.470, -.449, y) * ss(1.71, 1.67, z) * ss(.112 + .26 * (y + .257), .096 + .26 * (y + .257), x)
        return _mix(C, _rgb(125, 19, 39), inside * ss(.27, .74, N[:, 2]))
    if part == 'tail':
        under, f = _tail(P)
        c = _mix(C, _rgb(140, 35, 45), ss(.55, -.16, N[:, 2]))
        c = _mix(c, _rgb(244, 102, 87), .76 * ss(.55, .72, f))
        c = _mix(c, _rgb(255, 195, 116), under)
        return _mix(c, _rgb(85, 15, 25), .89 * ss(.093, .012, np.minimum(f, 1 - f)) * (1 - .67 * under))
    if part == 'tailblade':
        return _mix(C, _rgb(255, 212, 86), ss(-.45, .31, N[:, 2]))
    if part == 'wingbone':
        c = _mix(C, _rgb(94, 21, 33), .68 * ss(.20, -.1, N[:, 2]))
        return _mix(c, _rgb(227, 74, 64), ss(.01, .62, N[:, 1] + .3 * N[:, 2]) * ss(.11, .40, x))
    if part in ('claws_foot', 'claws_hand', 'spur', 'wingclaw'):
        return _mix(C, _rgb(196, 126, 137), .71 * ss(.27, -.48, N[:, 2]))
    return C


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    edge = ss(.13, .00, np.minimum(u, 1 - u))
    c = np.tile(base, (len(P), 1))
    if side == 'out':
        c = _mix(c, _rgb(151, 31, 35), .73 * edge + .19 * ss(.37, .82, v))
        c = _mix(c, _rgb(251, 111, 96), .58 * ss(.65, .30, v))
        if name == 'web5':
            c = _mix(c, _rgb(137, 37, 37), .82 * ss(.26, .96, u))
        elif name.startswith('web'):
            c = _mix(c, _rgb(254, 107, 100), .46 * ss(.24, .16, np.abs(u - .37)) * ss(.89, .47, v))
    elif name in ('web1', 'web2'):
        c = _mix(_rgb(115, 22, 34), _rgb(156, 25, 39), ss(.21, .32, u))
        c = _mix(c, _rgb(172, 36, 42), .78 * ss(.24, .34, u) * ss(.51, .44, u))
    else:
        c = _mix(c, _rgb(255, 206, 121), .91 * ss(.33, .53, u + v * .16))
        c = _mix(c, _rgb(227, 127, 92), .75 * ss(.56, .15, v))
        c = _mix(c, _rgb(144, 14, 31), .70 * edge)
    return c, lambda q: np.zeros(len(q)), np.full(len(P), .83)


def detail(part, HP, HN, Scales, noise):
    # 保持する凹凸は大きな面の折り返し。細かなうろこでハイライトを分断しない。
    r = .60 if part in ('claws_hand', 'claws_foot', 'wingclaw', 'tailblade') else .81

    def flat(q):
        return np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r)
    return flat


TEXEL = {'head': 2.32, 'jaw': 1.13, 'teeth': .85, 'claws_hand': .97, 'claws_foot': .90,
         'wingbone': .85, 'wingclaw': .88, 'tailblade': .72, 'tail': .85,
         **{f'web{i}': .59 for i in range(1, 6)}}
