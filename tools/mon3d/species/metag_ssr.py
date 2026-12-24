"""鋼装竜。三本角の面頬、分割装甲、裂けた翼と黒い翼端。"""
import numpy as np
from scipy import ndimage
from skimage import draw, measure

from fire import MOTION, Ridge, LEG, ARM, TAIL, BONES as FIRE_BONES, BONE_R as FIRE_RADII
from sculpt import Part, rot, smoothstep as ss, spline

NAME = 'metag_ssr'
CRISP = True
EXTRA = {'glow': .54, 'dim': .49, 'bound': 2.0}
SHADE = (.78, .68, .72)
PALETTE = {
    'skin': (247, 112, 13), 'dark': (193, 74, 21), 'blue': (40, 85, 138),
    'steel': (136, 135, 130), 'rim': (72, 70, 68), 'black': (35, 29, 34),
    'claw': (248, 238, 206), 'horn': (108, 71, 43),
    'mouth': (80, 10, 10), 'tongue': (228, 65, 42),
    'wing': (100, 66, 129), 'missile': (43, 41, 47),
}
TEXEL = {'mask': 1.84, 'eyes': 3.20, 'face': 1.22, 'jaw': 1.26, 'fangs': .88, 'jawfangs': .88,
         'horns': 1.05, 'chestplate': 1.38, 'spineplate': 1.68, 'pipes': 1.12,
         'collar': 1.35, 'gauntlet': 1.22, 'pauldron': 1.29, 'knives': 1.05,
         'body': 1.06, 'tail': .92, 'wing': .86, 'missile': 1.45, 'talons': .9}

# 共通の二足竜と同じ親子関係。太い尾の付け根は腰側に残す。
BONES = {
    **FIRE_BONES,
    'neck': ('chest', (0, .0, 1.425), (0, -.09, 1.64)),
    'head': ('neck', (0, -.113, 1.696), (0, -.45, 1.79)),
    'jaw': ('head', (0, -.252, 1.584), (0, -.457, 1.412)),
    'thighL': ('hips', (.214, .025, .796), (.397, -.118, .468)),
    'shinL': ('thighL', (.397, -.118, .468), (.439, .051, .161)),
    'footL': ('shinL', (.439, .051, .161), (.454, -.078, .077)),
    'toeL': ('footL', (.454, -.078, .077), (.498, -.339, .044)),
    'clavL': ('chest', (.113, .018, 1.36), (.272, -.022, 1.363)),
    'armL': ('clavL', (.272, -.022, 1.363), (.416, .051, 1.099)),
    'foreL': ('armL', (.416, .051, 1.099), (.449, .026, .925)),
    'handL': ('foreL', (.449, .026, .925), (.462, -.018, .808)),
    'tail1': ('hips', (0, .374, .624), (.055, .520, .433)),
    'tail2': ('tail1', (.055, .520, .433), (.183, .611, .305)),
    'tail3': ('tail2', (.183, .611, .305), (.361, .674, .245)),
    'tail4': ('tail3', (.361, .674, .245), (.601, .714, .242)),
    'tail5': ('tail4', (.601, .714, .242), (.830, .737, .131)),
    'wingAL': ('chest', (.493, .321, 1.306), (.711, .358, 1.53)),
    'wingBL': ('wingAL', (.711, .358, 1.53), (1.16, .330, 1.853)),
    'podL': ('hips', (1.052, -0.051, 0.612), (1.102, -0.071, 0.512)),
    'wing1L': ('wingBL', (.836, .375, 1.38), (1.071, .368, 1.119)),
    'wing2L': ('wingBL', (.728, .373, 1.361), (.762, .387, .591)),
    'wing3L': ('wingBL', (.538, .391, 1.321), (.516, .432, 1.030)),
}
BONE_R = {**FIRE_RADII, 'pod': .12, 'head': .157, 'jaw': .115, 'neck': .172, 'arm': .105,
          'wingA': .123, 'wingB': .133, 'wing1': .135, 'wing2': .155, 'wing3': .114,
          'tail1': .158, 'tail2': .139, 'tail3': .096, 'tail4': .076, 'tail5': .065}
WING = ['chest', 'wingA', 'wingB', 'wing1', 'wing2', 'wing3']


def piece(name, tris, bones, voxel=.005, only=False):
    p = Part(name, voxel=voxel, tris=tris, only=only, soft=.002)
    if isinstance(bones, str):
        p.bone = bones
    else:
        p.bones = bones
    return p


# 指の芯と爪の始点を共用する。
TOES = [(.388, -.245, -.009, .99), (.49, -.232, .043, 1.), (.60, -.080, .112, .97)]
FINGERS = [(.409, .054, .896, -.013), (.474, .032, .885, -.018), (.542, .074, .866, -.031)]
TAIL_PATH = [
    (0, .081, .787, .188), (0, .260, .702, .184), (.008, .409, .560, .167),
    (.055, .520, .433, .154), (.183, .611, .305, .132), (.361, .674, .245, .093),
    (.601, .714, .242, .061), (.731, .724, .198, .037), (.830, .737, .131, .003),
]


def anatomy():
    b = piece('body', 1650, ['hips', 'spine', 'chest', 'neck', 'head'] + LEG, .0074)
    b.ball((0, .043, .782), (.269, .223, .226), k=.062)
    b.ball((0, -.065, .808), (.249, .201, .258), k=.074)
    b.ball((0, -.005, 1.009), (.255, .223, .269), k=.063)
    b.ball((0, .007, 1.225), (.258, .223, .240), k=.061)
    b.box((0, -.067, 1.252), (.212, .155, .143), round=.114, k=.040)
    b.ball((.118, .092, 1.329), (.121, .131, .151), rot(0, 18), k=.040, mirror=True)
    b.cone((.055, .016, 1.442), (.23, .004, 1.36), .140, .101, k=.045, mirror=True)
    b.chain([(0, .023, 1.354, .198), (0, .008, 1.461, .194),
             (0, -.026, 1.588, .182), (0, -.114, 1.756, .166)], n=3, k=.033)
    b.cone((.093, -.104, 1.36), (.102, -.172, 1.652), .085, .084, k=.036, mirror=True)

    # 斜めに張り出す腿から、幅を保った足首と低い三趾へ。
    b.ball((.282, .007, .706), (.180, .198, .245), rot(22, -32), k=.054, mirror=True)
    b.cone((.253, .023, .780), (.398, -.098, .493), .181, .140, k=.037, mirror=True)
    b.ball((.348, -.079, .651), (.159, .165, .235), rot(20, -30), k=.035, mirror=True)
    b.ball((.332, -.165, .641), (.106, .084, .173), rot(22, -27, -10), k=.029, mirror=True)
    b.box((.395, -.128, .479), (.129, .137, .113), rot(22, -18), round=.082, k=.036, mirror=True)
    b.cone((.398, -.108, .447), (.440, .048, .165), .111, .096, k=.042, mirror=True)
    b.ball((.411, .026, .331), (.112, .100, .144), rot(-30, -10), k=.028, mirror=True)
    b.cone((.440, .050, .169), (.464, -.144, .095), .095, .104, k=.031, mirror=True)
    # かかとは後ろからも接地面が見えるように、足の外側へ広げる。
    b.box((.456, .038, .085), (.128, .130, .087), rot(0, 0, 15),
          round=.052, k=.033, mirror=True)
    b.ball((.515, -.048, .073), (.137, .104, .073), rot(0, 0, 15), k=.023, mirror=True)
    b.ball((.494, -.137, .094), (.149, .145, .089), rot(0, 0, 20), k=.027, mirror=True)
    f = piece('talons', 288, LEG, .0035)
    for x, y, dx, s in TOES:
        b.cone((.464 + (x - .46) * .75, -.123, .100), (x, y, .065),
               .066, .058 * s, k=.015, mirror=True)
        f.chain([(x, y + .012, .059, .035 * s), (x + dx * .25, y - .021, .067, .042 * s),
                 (x + dx * .73, y - .076 * s, .048, .029 * s), (x + dx, y - .113 * s, .015, .004)],
                n=3, k=.003, mat='claw', mirror=True)
    a = piece('arm', 378, ['chest'] + ARM, .005, 'R')
    a.ball((.246, -.004, 1.353), (.135, .125, .117), rot(0, 20), k=.022)
    a.cone((.270, .002, 1.334), (.409, .056, 1.099), .105, .079, k=.033)
    a.ball((.345, -.035, 1.224), (.093, .084, .142), rot(21, -32), k=.024)
    a.ball((.337, .070, 1.246), (.091, .075, .144), rot(14, -28), k=.030)
    a.cone((.408, .053, 1.11), (.451, .092, .925), .087, .075, k=.031)
    a.ball((.432, .052, 1.052), (.104, .113, .135), rot(-12, -14), k=.024)
    a.ball((.464, .095, .929), (.102, .099, .091), rot(-19, 0), k=.023)
    c = piece('handclaws', 134, ['chest'] + ARM, .003, 'R')
    for x, y, z, dx in FINGERS:
        a.cone((.455 + (x - .46) * .67, .088, .931), (x, y, z), .048, .041, k=.009)
        c.chain([(x, y, z + .012, .026), (x, y - .018, z - .016, .032),
                 (x + dx * .52, y - .036, z - .069, .024),
                 (x + dx, y + .035, z - .117, .003)], n=3, k=.002, mat='claw')
    tail = piece('tail', 432, ['hips', 'spine'] + TAIL, .0068, True)
    tail.chain(TAIL_PATH, n=5, k=.006)
    return [b, f, a, c, tail]


def head_parts():
    # 口先の中央を下げて、鼻梁から左右の目の上まで一枚の面頬にする。
    h = piece('mask', 590, 'head', .0035)
    h.add(Ridge([
        (0, -.505, 1.692), (.077, -.453, 1.738), (.108, -.421, 1.689),
        (.121, -.392, 1.736), (.172, -.293, 1.720), (.191, -.220, 1.693),
        (.175, -.125, 1.744), (.133, -.025, 1.799), (.079, .011, 1.839),
        (0, .019, 1.856), (0, -.460, 1.825), (.064, -.420, 1.838),
        (.131, -.352, 1.872), (.168, -.303, 1.884), (.193, -.214, 1.877),
        (.175, -.131, 1.902), (.132, -.070, 1.947), (0, -.054, 1.986),
        (0, -.213, 2.010), (.090, -.247, 1.990), (.142, -.243, 1.947),
        (.066, -.344, 1.938), (0, -.380, 1.915)
    ], .008, True), mat='steel')
    # 後頭部のかぶとを首の外に回し、最上段の節をその内側へ差し込む。
    h.add(Ridge([(0, .105, 1.774), (.091, .081, 1.763), (.165, .007, 1.698),
                 (.193, -.058, 1.732), (.190, -.052, 1.877), (.151, .040, 1.906),
                 (.084, .078, 1.942), (0, .084, 1.955), (0, -.111, 2.000),
                 (.107, -.126, 1.967), (.172, -.111, 1.885), (.129, -.128, 1.754),
                 (0, -.079, 1.751)], .007, True), k=.009, mat='steel')
    # 中央の五角形の張り出しと耳の下まで回る頬当て。
    h.add(Ridge([(0, -.542, 1.659), (.081, -.464, 1.740), (.110, -.419, 1.688),
                 (.100, -.419, 1.789), (.060, -.433, 1.844), (0, -.437, 1.868),
                 (0, -.390, 1.809), (.078, -.365, 1.749), (0, -.399, 1.716)],
                .005, True), k=.005, mat='steel')
    h.add(Ridge([(.188, -.321, 1.771), (.164, -.336, 1.738), (.201, -.218, 1.644),
                 (.215, -.179, 1.777), (.203, -.117, 1.813), (.171, -.035, 1.797),
                 (.157, -.095, 1.677), (.157, -.172, 1.814), (.142, -.313, 1.787)],
                .006), k=.006, mirror=True, mat='steel')
    h.ball((.165, -.360, 1.815), (.029, .034, .049), rot(-22, 18, -25),
           k=.004, cut=True, mirror=True, mat='rim')
    # 目はくぼみの奥では陰に沈むので、面頬の斜面に沿う三角形の眼球にする。
    eye = piece('eyes', 104, 'head', .0017)
    eye.add(Ridge([(x, y + dy, z) for x, y, z in (
        (.103, -.428, 1.756), (.126, -.410, 1.813), (.159, -.349, 1.878),
        (.174, -.339, 1.823), (.164, -.357, 1.786), (.145, -.385, 1.768)
    ) for dy in (0, .030)], .003), mat='black', mirror=True)
    horns = piece('horns', 264, 'head', .0038)
    horns.add(Ridge([(0, -.503, 1.822), (.041, -.466, 1.847), (.035, -.391, 1.877),
                     (0, -.379, 1.919), (0, -.470, 2.245), (.025, -.468, 1.979),
                     (0, -.511, 1.915), (0, -.407, 1.821)], .003, True), mat='horn')
    horns.chain([(.146, -.176, 1.878, .044), (.251, -.168, 1.916, .039),
                 (.352, -.160, 1.965, .034), (.377, -.154, 2.014, .021),
                 (.387, -.142, 2.112, .003)], n=4, k=.004, mat='horn', mirror=True)

    face = piece('face', 222, 'head', .0043)
    face.add(Ridge([(0, -.496, 1.686), (.070, -.465, 1.671), (.101, -.424, 1.675),
                    (.149, -.319, 1.689), (.173, -.216, 1.676), (.131, -.072, 1.739),
                    (.101, -.356, 1.790), (0, -.434, 1.771), (0, -.452, 1.670),
                    (0, -.110, 1.660)], .007, True))
    face.ball((.056, -.464, 1.683), (.050, .030, .027), rot(0, -7, 25), k=.006, mirror=True)
    face.ball((.140, -.181, 1.657), (.050, .127, .123), rot(-19, -7, 2), k=.014, mirror=True)
    # 口腔の奥。顎を開いた時も後ろまで抜けない深さを持たせる。
    face.ball((0, -.236, 1.592), (.158, .107, .122), k=.011, mat='mouth')

    j = piece('jaw', 314, 'jaw', .0037)
    j.add(Ridge([(.052, -.462, 1.400), (.087, -.423, 1.400), (.110, -.384, 1.431),
                 (.162, -.271, 1.590), (.156, -.182, 1.640), (.135, -.125, 1.647),
                 (.096, -.168, 1.544), (.089, -.270, 1.434), (.074, -.370, 1.406),
                 (0, -.393, 1.380), (0, -.455, 1.380), (0, -.456, 1.422)],
                .009, True))
    j.chain([(.145, -.188, 1.635, .039), (.146, -.279, 1.576, .030),
             (.101, -.390, 1.450, .030), (.066, -.426, 1.408, .030),
             (0, -.444, 1.401, .024)], n=3, k=.012, mirror=True)
    j.ball((0, -.344, 1.493), (.111, .135, .048), rot(41), k=.006, mat='mouth')
    j.ball((.018, -.392, 1.501), (.046, .070, .038), rot(47, 18, 1), k=.011,
           mat='tongue', mirror=True)
    # 上下で大きさと並びを変え、前歯の間から赤い舌が見えるようにする。
    teeth = []
    for name, bone, row, sign in (
        ('fangs', 'head', [(.031, -.471, 1.680, .017, .053), (.078, -.445, 1.684, .020, .077),
                           (.110, -.398, 1.674, .015, .050), (.131, -.352, 1.683, .015, .050),
                           (.143, -.296, 1.685, .013, .046)], -1),
        ('jawfangs', 'jaw', [(.025, -.455, 1.413, .017, .049), (.067, -.444, 1.427, .021, .066),
                            (.094, -.411, 1.453, .019, .062), (.115, -.378, 1.490, .018, .055),
                            (.131, -.345, 1.536, .017, .052)], 1),
    ):
        t = piece(name, 166, bone, .0025)
        for x, y, z, r, length in row:
            t.cone((x, y, z), (x * .965, y - .008, z + length * sign), r, .0018,
                   k=.001, mat='claw', mirror=True)
        teeth.append(t)
    return [h, eye, horns, face, j] + teeth


def panel(p, outline, y, depth, bend=0., mirror=False, mat='steel'):
    pts = [(x, y + bend * abs(x) + d, z) for x, z in outline for d in (0, depth)]
    p.add(Ridge(pts, .006, not mirror), k=.004, mat=mat, mirror=mirror)


def armour():
    trunk = ['chest', 'spine']
    c = piece('chestplate', 274, trunk, .0046)
    panel(c, [(.007, 1.212), (.152, 1.174), (.211, 1.210), (.222, 1.276),
              (.195, 1.364), (.116, 1.330), (.007, 1.303)], -.285, .092, .32, True)
    panel(c, [(0, 1.213), (.081, 1.183), (.071, 1.122), (.040, 1.041),
              (0, 1.040)], -.262, .065, .19)
    # 背中の枠は翼の差し口を囲む。中央の脊柱・下側の放熱板を一段高くする。
    s = piece('spineplate', 432, trunk + ['neck'], .0043)
    panel(s, [(0, 1.405), (.099, 1.346), (.185, 1.246), (.160, 1.089),
              (.085, 1.072), (0, 1.055)], .277, -.098, -.32)
    s.chain([(.047, .249, 1.352, .028), (.086, .228, 1.401, .027),
             (.151, .189, 1.363, .029), (.191, .161, 1.305, .032),
             (.182, .179, 1.208, .030), (.149, .204, 1.161, .043)],
            n=3, k=.008, mat='steel', mirror=True)
    s.ball((.138, .223, 1.311), (.065, .073, .112), rot(-7, -11),
           k=.005, mat='steel', mirror=True)
    panel(s, [(0, 1.411), (.052, 1.404), (.044, 1.25), (.065, 1.151),
              (0, 1.133)], .304, -.080, -.33)
    panel(s, [(0, 1.157), (.061, 1.152), (.071, 1.094), (.042, .982),
              (0, .980)], .293, -.099, -.19)
    n = piece('collar', 246, ['chest', 'neck', 'head'], .0042)
    # 頸部に沿って重なる節。上ほど幅と奥行きを絞る。
    for i in range(7):
        z = 1.409 + i * .059
        y = neck_y(z)
        n.box((0, y, z), (.057 - .0017 * i, .055, .039), rot(30), round=.020,
              k=.003, mat='steel')
    p = piece('pipes', 254, ['spine', 'chest', 'hips'], .0046)
    p.chain([(.049, -.237, 1.102, .036), (.134, -.207, 1.062, .034),
             (.191, -.157, 1.035, .034), (.245, -.067, 1.054, .034),
             (.252, .032, 1.059, .035), (.210, .147, 1.029, .035),
             (.167, .190, 1.001, .033), (.046, .254, 1.057, .032)],
            n=4, k=.002, mat='steel', mirror=True)
    return [c, s, n, p]


def neck_y(z):
    return np.interp(z, [1.39, 1.47, 1.59, 1.73, 1.79], [.248, .220, .175, .095, .054])


class Sleeve:
    """両端を面取りした円筒。軸に垂直な面を残すため、球状に丸めない。"""
    def __init__(self, p, q, r0, r1, edge=.005):
        self.p, self.q = np.asarray(p), np.asarray(q)
        self.r0, self.r1, self.edge = r0, r1, edge
        self.length = np.linalg.norm(self.q - self.p)
        self.axis = (self.q - self.p) / self.length

    def bounds(self):
        r = max(self.r0, self.r1)
        return np.minimum(self.p, self.q) - r, np.maximum(self.p, self.q) + r

    def dist(self, x, y, z):
        x, y, z = x - self.p[0], y - self.p[1], z - self.p[2]
        h = x * self.axis[0] + y * self.axis[1] + z * self.axis[2]
        side = np.sqrt(np.maximum(0., x*x + y*y + z*z - h*h))
        side -= self.r0 + (self.r1 - self.r0) * np.clip(h / self.length, 0, 1)
        end = np.maximum(-h, h - self.length)
        return np.maximum(side, end) + np.maximum(self.edge * 2 - np.abs(side - end), 0) ** 2 / (8 * self.edge)


# 機械腕。肩と肘が回っても互いに支点を覆うよう、装甲を関節にかぶせる。
ELBOW = np.array([.414, .050, 1.108])
WRIST = np.array([.496, .153, .837])
AXIS = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)


def mechanical_arm():
    a = piece('pauldron', 388, ['chest'] + ARM, .0044, True)
    a.ball((.273, -.014, 1.350), (.128, .146, .146), rot(0, -25), k=.004, mat='rim')
    a.box((.302, -.029, 1.362), (.098, .139, .127), rot(4, -26, 3),
          round=.047, k=.006, mat='steel')
    origin = np.array([.302, -.014, 1.362])
    axis = rot(0, -26)[:, 0]
    a.add(Sleeve(origin + axis * .004, origin + axis * .123, .149, .136, .022),
          k=.008, mat='steel')
    a.ball(origin + axis * .105, (.051, .101, .101), rot(0, -26), k=.006, mat='steel')
    a.box((.366, .025, 1.217), (.083, .096, .123), rot(11, -28),
          round=.032, k=.003, mat='rim')
    a.box((.373, -.042, 1.211), (.059, .048, .117), rot(13, -28),
          round=.017, k=.004, mat='steel')
    a.ball(ELBOW, .100, k=.005, mat='rim')
    g = piece('gauntlet', 256, ARM, .0046, True)
    g.cone(ELBOW, WRIST - AXIS * .035, .099, .133, k=.006, mat='steel')
    g.add(Sleeve(ELBOW + AXIS * .196, ELBOW + AXIS * .286, .142, .148, .017),
          k=.006, mat='steel')
    g.ball(WRIST + AXIS * .020, (.126, .124, .107), k=.006, mat='steel')
    k = piece('knives', 238, ARM, .0039, True)
    for i in (-1, 0, 1):
        v = np.array([i * .092, -.056 * (1 - abs(i)) - .020, i * .016])
        p = WRIST + v
        k.chain([(*(p - AXIS * .018), .050),
                 (*(p + [i * .014 + .017, -.018, -.121]), .046),
                 (*(p + [i * .018 + .023, -.003, -.266]), .030),
                 (*(p + [i * .014 + .029, .018, -.446 + .058 * abs(i)]), .003)],
                n=4, k=.002, mat='steel')
    return [a, g, k]


# 翼は三本の長い稜の下に、垂れた薄い膜をつける。局所座標は付け根から
# 翼端への幅 u と高さ v。輪郭だけでなく裂け目も両面を貫通させる。
BORDER = [
    (.119, 1.207), (.135, 1.372), (.178, 1.552), (.241, 1.690), (.306, 1.778),
    (.304, 1.713), (.374, 1.822), (.351, 1.813), (.433, 1.878), (.557, 1.964),
    (.537, 1.928), (.694, 2.035), (.815, 2.081), (1.010, 2.127), (1.194, 2.144),
    (.936, 1.968), (.815, 1.893), (.825, 1.874), (.718, 1.830), (.736, 1.873),
    (.632, 1.762), (.683, 1.790), (.575, 1.685), (.748, 1.759), (.953, 1.803),
    (1.133, 1.805), (.965, 1.716), (.815, 1.642), (.839, 1.661), (.728, 1.594),
    (.751, 1.592), (.657, 1.557), (.699, 1.502), (.859, 1.555), (1.035, 1.547),
    (.926, 1.502), (.858, 1.489), (.888, 1.469), (.807, 1.447), (.853, 1.389),
    (.969, 1.212), (1.051, .991), (.946, 1.089), (.902, 1.126), (.881, 1.114),
    (.864, 1.075), (.878, .950), (.844, .978), (.823, .982), (.809, .928),
    (.800, .818), (.776, .638), (.754, .463), (.738, .532), (.725, .701), (.714, .877),
    (.661, 1.108), (.642, 1.167), (.617, 1.182), (.601, 1.164), (.609, 1.093),
    (.647, .975), (.563, 1.098), (.504, 1.144), (.445, 1.145), (.412, 1.105),
    (.391, 1.099), (.364, 1.156), (.278, 1.170), (.224, 1.164), (.171, 1.138),
]
TEARS = [
    [(.391, 1.572), (.418, 1.661), (.488, 1.715), (.461, 1.660)],
    [(.565, 1.815), (.624, 1.892), (.688, 1.908), (.641, 1.851)],
    [(.515, 1.287), (.535, 1.251), (.568, 1.229), (.552, 1.277)],
    [(.615, 1.345), (.626, 1.293), (.662, 1.250), (.647, 1.321)],
    [(.742, 1.221), (.772, 1.125), (.832, 1.023), (.815, 1.136)],
    [(.788, 1.319), (.826, 1.252), (.887, 1.200), (.842, 1.290)],
]


def wing_xyz(u, v, w=0):
    x = .28 + 1.120 * (u - .28) + .041 * (v - 1.36)
    z = 1.412 + .962 * (v - 1.36) - .364 * (u - .32)
    y = .181 + .168 * np.sin(np.clip(u - .12, 0, 1) * 3.1) + .056 * (1.36 - v)
    # 膜の付け根は輪状の受けの奥から立ち上げる。
    y += .061 * ss(.277, .104, u) * ss(1.48, 1.36, v)
    # 下縁は翼の面から前へ巻く。翼端の頭を肩より少し後ろに保つ。
    roll = ss(1.28, .535, v)
    return x - .090 * roll, y + w - .202 * roll, z


def wing_uv(P):
    u = np.abs(P[:, 0]) - .28
    v = P[:, 2] - 1.412 - .364 * .04
    det = 1.120 * .962 + .041 * .364
    h = 1.36 + (.364 * u + 1.120 * v) / det
    u += .090 * ss(1.28, .535, h)
    return .28 + (.962 * u - .041 * v) / det, 1.36 + (.364 * u + 1.120 * v) / det


def rays(u):
    # 弓なりの稜が膜の両面に浮かび上がる。
    d = u - .17
    return (1.385 + d * (1.119 - .406 * d), 1.316 + d * (.706 - .284 * d),
            1.271 + d * (.447 - .164 * d))


def membrane(h):
    u, v = np.mgrid[.07:1.22:h, .43:2.18:h]
    shape = np.zeros(u.shape, bool)
    for i, loop in enumerate([BORDER] + TEARS):
        q = (np.array(loop) - [.07, .43]) / h
        shape[draw.polygon(*q.T, shape=u.shape)] = i == 0
    distance = ndimage.distance_transform_edt(shape) - ndimage.distance_transform_edt(~shape)
    return u, v, ndimage.gaussian_filter(distance, .95) * h


class Wing(Part):
    def __init__(self):
        super().__init__('wing', voxel=.0046, tris=1490)
        self.bones = WING

    def mesh(self, half=False):
        h = self.voxel
        u, v, d = membrane(h)
        # 高さの違う三つの厚い筋と薄膜のひだ。先端に向かって薄くする。
        a, b, c = rays(u)
        rib = sum(np.exp(-((v - r) / .045) ** 2) for r in (a, b, c))
        fan = np.sin(22 * (u - .36) + 6.5 * (v - 1.28))
        fold = .026 * fan * ss(1.40, 1.14, v)
        thick = .014 + .029 * ss(.92, .18, u) * rib + .037 * ss(.46, .15, u)
        thick *= .44 + .56 * ss(0., .040, d)
        w = np.arange(-.112, .115, h)
        edge = np.abs(w[None, None, :]) - thick[:, :, None]
        f = np.maximum(-d[:, :, None], edge) + np.maximum(
            .009 - np.abs(d[:, :, None] + edge), 0) ** 2 / .036
        p, t, _, _ = measure.marching_cubes(f, 0, spacing=(h, h, h))
        q, r, s = (p + [.07, .43, w[0]]).T
        ripple = ndimage.map_coordinates(fold, [(q - .07) / h, (r - .43) / h])
        return np.stack(wing_xyz(q, r, s + ripple), 1), t[:, ::-1]

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index('wing')] = 1.
        return w


FIN_ROOT = np.array(wing_xyz(.758, .538))
FISH = FIN_ROOT + [.360, -.230, .150]            # 翼端から離して宙に浮かべる
FISH_ROT = rot(0, 15, -65)


def wing_tips():
    # シャチの形の浮遊ミサイル。翼とは骨も網も分かれ、独りで漂う(動きは mon3d_motion.js の pod)。
    p = piece('missile', 520, 'pod', .0044)

    def at(x, y, z):
        return FISH + FISH_ROT @ [x, y, z]

    p.ball(at(.043, 0, .003), (.165, .103, .105), FISH_ROT, k=.010, mat='missile')
    p.ball(at(.135, 0, -.027), (.093, .093, .067), FISH_ROT, k=.016, mat='missile')
    p.ball(at(.083, 0, -.067), (.121, .083, .040), FISH_ROT, k=.006, mat='missile')
    p.cone(at(-.039, 0, .010), at(-.206, .007, .054), .075, .013, k=.012, mat='missile')
    p.cone(at(-.030, 0, .075), at(-.120, .004, .205), .040, .004, k=.010, mat='missile')     # 背びれ
    p.add(Sleeve(at(-.150, .005, .040), at(-.245, .008, .063), .050, .060, .006), k=.004, mat='steel')     # 噴射口
    p.cone(at(-.042, .014, .052), at(-.174, .037, .135), .041, .005, k=.004, mat='missile')
    for sign in (-1, 1):
        p.cone(at(-.026, .052 * sign, -.010), at(-.147, .149 * sign, -.047),
               .037, .0025, k=.006, mat='missile')
        p.cone(at(-.085, .034 * sign, .015), at(-.227, .083 * sign, .088),
               .031, .003, k=.005, mat='missile')
    return p


def parts():
    return anatomy() + head_parts() + armour() + mechanical_arm() + [Wing(), wing_tips()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


# 彩色。面の明暗と縁の照り返しを分け、細い線にも濃い下地を置く。
def rgb(r, g, b):
    return np.array([r, g, b]) / 255.


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0., 1.)[:, None]


def line(d, width, blur=.002):
    return ss(width + blur, width - blur, np.abs(d))


def steel(C, N):
    nx, ny, nz = N.T
    light = -.44 * nx + .52 * np.abs(ny) + .59 * nz
    c = mix(C, rgb(74, 72, 71), .84 * ss(.50, -.20, light))
    c = mix(c, rgb(160, 160, 154), .57 * ss(.48, .67, light))
    return mix(c, rgb(234, 233, 222), .51 * line(light - .792, .026, .020))


def paint(part, P, N, C, noise):
    if part in ('body', 'arm', 'tail'):
        return hide(part, P, N, C)
    if part == 'eyes':
        return eyes(P)
    if part == 'mask':
        return mask_paint(P, N, steel(C, N))
    if part in ('horns', 'jaw', 'face', 'fangs', 'jawfangs', 'talons', 'handclaws'):
        return organic(part, P, N, C)
    if part == 'wing':
        return plumes(P, N, C)
    if part == 'missile':
        c = tip_paint(P, N, C)
        h = ((P - FISH) @ FISH_ROT)[:, 0]
        c = mix(c, steel(np.tile(rgb(136, 135, 130), (len(P), 1)), N), ss(-.146, -.150, h) * (np.linalg.norm(((P - FISH) @ FISH_ROT)[:, 1:] - [.006, .05], axis=1) < .075))
        r = np.linalg.norm(P - (FISH + FISH_ROT @ [-.245, .008, .063]), axis=1)
        return mix(c, rgb(236, 92, 16), ss(.040, .026, r))       # 噴射口の奥の火
    return plating(part, P, N, steel(C, N))


def seams(part, q):
    # 板の切れ目は法線にも彫り、照明が回っても縁の厚みを残す。
    x, y, z = q.T
    if part == 'mask':
        groove = x - (.086 + .105 * (z - 1.83) + .060 * (y + .26))
        return -.0036 * line(groove, .006, .005) * ss(1.809, 1.882, z)
    if part == 'collar':
        return -.004 * ss(.25, .49, collar_phase(y, z))
    if part == 'pipes':
        return -.0026 * line(pipe_joint(x, y), .22, .22)
    if part == 'spineplate':
        spine = x - .055 - .019 * np.sin((z - 1.087) * 22.)
        d = -.0035 * line(spine, .006, .004)
        for x0, z0, w, h in ((.122, 1.138, .030, .036), (0, 1.064, .031, .052),
                             (0, 1.362, .019, .022)):
            v = z - z0
            mask = ss(.005, -.005, np.maximum(np.abs(v) - h, np.abs(x - x0) - w))
            d += mask * (.0028 * np.sin(3 * np.pi * v / h) - .003)
        return d * ss(.19, .240, y)
    if part == 'gauntlet':
        h = (q - ELBOW) @ AXIS
        return -.003 * sum(line(h - r, .006, .004) for r in (.052, .207, .274, .326))
    return np.zeros(len(q))


def collar_phase(y, z):
    return np.abs(((z - 1.409) / .059 - (y - neck_y(z)) * 6. + .5) % 1 - .5)


def pipe_joint(x, y):
    return np.sin(np.arctan2(y, x) * 15. + .5)


def detail(part, HP, HN, Scales, noise):
    rough = .48 if part in ('mask', 'knives', 'gauntlet', 'pauldron', 'chestplate',
                            'spineplate', 'pipes', 'collar', 'missile') else .79

    def surface(q):
        return seams(part, q), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return surface


def tail_marks(P):
    # 尾に沿う長さと上面からの角度。曲がった先まで縞の幅を連続させる。
    from scipy.spatial import cKDTree
    path = spline(TAIL_PATH, 60)[:, :3]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    tangent = np.gradient(path, axis=0)
    tangent /= np.linalg.norm(tangent, axis=1)[:, None]
    j = cKDTree(path).query(P)[1]
    t = tangent[j]
    v = P - path[j]
    a = (v * t).sum(1)
    length = s[j] + a
    v -= t * a[:, None]
    v /= np.linalg.norm(v, axis=1)[:, None] + 1e-8
    top = (v[:, 2] - t[:, 2] * (v * t).sum(1)) / np.sqrt(1 - t[:, 2] ** 2)
    d = np.full(len(P), 1.)
    for ctr, w, reach in ((.194, .020, .6), (.331, .033, -.49), (.507, .032, -.88),
                          (.668, .030, -.69), (.843, .024, -.15), (1.031, .017, .12),
                          (1.217, .013, .23)):
        f = ss(reach, .94, top)
        h = length - ctr - (1. - top) * .064
        d = np.minimum(d, np.maximum(np.abs(h) - w * np.sqrt(f), (reach - top) * .04))
    for ctr, w in ((.593, .019), (.791, .023), (.949, .021), (1.105, .016), (1.296, .013)):
        h = length - ctr + .030 * top
        d = np.minimum(d, np.maximum(np.abs(h) - w * ss(-.04, -.8, top), .039 * (top + .04)))
    return d


def hide(part, P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    light = nz - .24 * nx + .25 * np.abs(ny)
    shade = ss(.145, -.077, light)
    c = mix(C, rgb(188, 75, 24), .81 * shade)
    c = mix(c, rgb(255, 128, 17), .45 * ss(.22, .50, light))
    facet = ss(.987, 1.03, .25 * nx + .90 * np.abs(ny) + .46 * nz)
    c = mix(c, rgb(255, 178, 63), .25 * facet)
    if part == 'arm':
        crease = line(z - 1.134 + .52 * (x - .389), .005, .004) * ss(-.23, -.78, nz)
        c = mix(c, rgb(183, 67, 25), .57 * ss(.20, .66, ny) * ss(.58, .09, nz + .47 * nx))
        for ctr in (.442, .512):
            finger = line(x - ctr + .24 * (z - .88), .005, .003)
            crease = np.maximum(crease, finger * ss(.945 - .35 * (ctr - .44), .882, z))
        return mix(c, rgb(129, 44, 15), .80 * crease)
    if part == 'tail':
        d = tail_marks(P)
        c = mix(c, rgb(255, 175, 63), .52 * ss(.954, .990, nz + .39 * ny - .12 * nx))
        c = mix(c, rgb(192, 72, 21), .60 * ss(-.1, -.58, nz))
    else:
        # 腿の内側で鋭く切れる二本の弧。脇腹と首は反対向きにそらす。
        d = np.ones(len(x))
        for start, top, width in ((.209, .838, .028), (.253, .723, .023)):
            a = np.clip((x - start) / (.467 - start), 0, 1)
            h = z - top + .188 * (1 - a) ** 2 + .018 * (1 - np.abs(ny))
            w = width * (1 - (1 - a) ** 2.2)
            d = np.minimum(d, np.maximum(start - x, np.abs(h) - w))
        h = z - 1.018 + .82 * x + 3.8 * (x - .115) ** 2
        w = .024 * np.sqrt(ss(.063, .146, x) * ss(.232, .193, x))
        d = np.minimum(d, np.maximum.reduce([np.abs(h) - w, .077 - x, x - .226]))
        for row in (1.139, 1.249):
            h = z - row - .062 * (1 - np.abs(ny)) + .028 * np.abs(ny)
            w = .022 * ss(.052, .158, x)
            d = np.minimum(d, np.maximum(np.abs(h) - w, .091 - x))
        for row in (1.500, 1.588, 1.678):
            h = z - row + .070 * (x / .16) ** 2
            w = .021 * ss(.164, .080, x)
            d = np.minimum(d, np.maximum.reduce([np.abs(h) - w, x - .157, -.025 - y]))
        # 腹は一続きの橙色。足先・膝・腰に小さく影を残す。
        c = mix(c, rgb(247, 113, 15), .83 * ss(.245, .17, x) * ss(-.116, -.20, y) * ss(.53, .73, z))
        c = mix(c, rgb(157, 57, 21), .57 * ss(-.49, -.76, nz) * ss(.28, .44, x))
        # 脚の後ろ側を一段深い朱橙に落とし、ふくらはぎに細長い光を残す。
        rear = ss(.02, .60, ny) * ss(.79, .53, z) * ss(.17, .29, x)
        shine = ss(.98, .82, .40 * nx + .84 * ny + .46 * nz)
        c = mix(c, rgb(193, 72, 24), .71 * rear * shine)
        # 足首の側面はふくらはぎからかかとへ先細りの影をつなぐ。
        ankle = ss(.415, .345, z) * ss(.11, .195, z)
        fold = x - .468 + .14 * (z - .295) + 1.74 * (z - .28) ** 2
        c = mix(c, rgb(159, 53, 15), .67 * line(fold, .013 * ankle, .004) * rear * ankle)
        c = mix(c, rgb(129, 44, 15), .74 * ss(.034, .012, z) * ss(.26, .34, x))
        # 足の甲と膝の折り返し。線の両端が細くなるように描く。
        m = ss(.012, -.093, y)
        crease = line(z - .478 - .35 * (x - .384) - 4.8 * (x - .39) ** 2,
                      .006 * ss(.099, .020, np.abs(x - .394)), .003)
        c = mix(c, rgb(123, 43, 20), .73 * crease * m * ss(.13, .073, np.abs(x - .392)))
        for ctr in (.434, .538):
            toe = line(x - ctr - .094 * (y + .15), .005, .003) * ss(-.098, -.184, y)
            c = mix(c, rgb(121, 41, 20), .65 * toe * ss(.17, .099, z))
    c = mix(c, rgb(42, 36, 55), .89 * ss(.008, .002, d))
    stripe = mix(rgb(45, 85, 136), rgb(26, 52, 95), .78 * shade)
    return mix(c, stripe, ss(.002, -.003, d))


def mask_paint(P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    dark = rgb(40, 34, 35)
    c = C
    # 額から後頭部にまわる二本の継ぎ目と立ち上がった縁。
    u = x - (.086 + .105 * (z - 1.83) + .060 * (y + .26))
    roof = ss(1.806, 1.889, z)
    rim = z - 1.907 + 1.73 * x ** 2 + .098 * np.abs(y + .190)
    c = mix(c, rgb(222, 220, 210), .9 * line(u + .010, .005) * roof)
    c = mix(c, dark, .90 * line(u, .006) * roof)
    c = mix(c, dark, .76 * line(rim - .040, .0038) * ss(.45, .70, np.abs(ny)))
    c = mix(c, dark, .75 * line(rim + .020, .0038) * ss(-.145, .012, y))
    back = ss(-.120, .016, y)
    seam = z - 1.797 + 2.27 * x * x
    c = mix(c, rgb(64, 61, 58), .95 * back * ss(.004, -.011, seam))
    c = mix(c, dark, .78 * line(seam, .004) * back)
    c = mix(c, rgb(217, 211, 194), .66 * line(seam - .013, .004) * back)
    # V字の縁の内側は鏡面の切り返しを残す。
    brow = 1.854 - .115 * (x / .112) ** 2 - z
    tip = ss(-.343, -.429, y)
    c = mix(c, dark, .83 * line(brow, .005) * tip)
    c = mix(c, rgb(83, 82, 79), .51 * ss(.028, .128, x) * tip)
    c = mix(c, rgb(224, 220, 206), .73 * line(x, .005) * tip)
    c = mix(c, dark, .91 * ss(-.45, -.70, nz) * ss(1.812, 1.759, z))

    return c


def eyes(P):
    x, y, z = P.T
    u = np.clip((x + y + .326) / .163, 0, 1)
    top = 1.759 + .121 * u
    bottom = 1.751 + .018 * u + .084 * u ** 6
    gap = np.minimum(z - bottom, top - z)
    sclera = mix(rgb(255, 231, 192), rgb(255, 255, 248), ss(1.77, 1.796, z))
    iris = np.hypot((u - .556) / .184, (z - 1.812) / .040)
    sclera = mix(sclera, rgb(70, 19, 5), ss(1.06, .96, iris))
    sclera = mix(sclera, rgb(226, 92, 15), ss(.96, .82, iris) * ss(1.825, 1.776, z))
    sclera = mix(sclera, rgb(26, 7, 4), ss(.63, .51, iris))
    sclera = mix(sclera, rgb(255, 255, 250), ss(.007, .004, np.hypot(.133 * (u - .588), z - 1.791)))
    return mix(rgb(29, 15, 16), sclera, ss(.001, .006, gap))


def organic(part, P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'horns':
        c = mix(C, rgb(54, 31, 18), .89 * ss(.18, -.09, nz - .44 * nx))
        c = mix(c, rgb(179, 127, 81), .70 * ss(.83, .90, .72 * nz + .68 * np.abs(ny)))
        c = mix(c, rgb(208, 152, 100), .79 * line(x - .012, .006) * ss(-.435, -.485, y))
        r = np.minimum(np.abs(x - .227 + .42 * (z - 1.904)), np.abs(x - .297 + .48 * (z - 1.930)))
        c = mix(c, rgb(28, 24, 34), line(r, .018))
        return mix(c, mix(rgb(47, 42, 55), rgb(101, 104, 133), ss(-.2, .68, nz)), line(r, .011))
    if part in ('face', 'jaw'):
        lip = ss(.23, .06, np.linalg.norm(C - rgb(*PALETTE['skin']), axis=1))
        c = mix(C, rgb(186, 63, 19), .82 * lip * ss(.12, -.28, nz))
        if part == 'face':
            c = mix(c, rgb(64, 9, 11), ss(1.668, 1.654, z) * ss(-.305, -.423, y))
            return mix(c, rgb(42, 9, 7), .87 * ss(-.38, -.7, nz) * ss(.153, .116, x))
        tongue = ss(.29, .12, np.linalg.norm(C - rgb(*PALETTE['tongue']), axis=1))
        bright = (1 - line(x, .004, .004) * ss(1.475, 1.510, z)) * ss(1.539, 1.480, z) * ss(-.400, -.427, y)
        c = mix(c, rgb(254, 90, 56), .89 * tongue * bright)
        rim = ss(1.394, 1.422, z) * ss(.112 + .32 * (y + .394), .098 + .32 * (y + .394), x)
        return mix(c, rgb(76, 12, 9), np.maximum(rim, lip * ss(-.15, .36, nz)) * (1 - tongue))
    c = mix(C, rgb(166, 144, 117), .89 * ss(.02, -.15, nz - .36 * nx))
    c = mix(c, rgb(255, 252, 231), ss(-.20, -.52, ny))
    return c


def plumes(P, N, C):
    u, v = wing_uv(P)
    a, b, c = rays(u)
    ink = rgb(31, 16, 49)
    # 膜は先端を藤色、付け根を濃紫に。大きな折り目に沿った影。
    w = mix(rgb(54, 31, 75), rgb(104, 82, 136), ss(.38, .84, u))
    w = mix(w, rgb(59, 31, 83), .73 * ss(c - .22, c, v))
    ripple = np.sin(22 * (u - .36) + 6.5 * (v - 1.28))
    w = mix(w, rgb(123, 97, 151), .55 * ss(.38, .58, ripple))
    for i, h in enumerate((c, b, a)):
        t = np.clip((u - .25) / .87, 0, 1)
        off = v - h + (.064 + .015 * i) * (1.0 - t ** 3)
        edge = off + .016 * np.sin(u * 23 + i) * np.sin(u * 9 + i)
        core = ss(-.008, .001, edge)
        plume = mix(rgb(68, 47, 94), rgb(98, 75, 128), ss(.29, .52, u))
        plume = mix(plume, rgb(56, 31, 90), ss(.59, 1.03, u))
        w = mix(w, plume, core)
        w = mix(w, rgb(53, 25, 80), .82 * ss(.052, .011, off) * core)
        w = mix(w, ink, .87 * line(edge, .006, .003))
        for start, end, bias in ((.26, .48, .023), (.45, .64, .068), (.630, .767, .101)):
            m = (u - start - i * .033) / (end - start)
            q = off - bias - .014 * m - .009 * np.sin(m * 7.)
            r = .016 * (1 - np.abs(2. * m - 1))
            d = np.abs(q) - r
            w = mix(w, ink, .92 * ss(.005, -.002, d) * core)
            w = mix(w, rgb(58, 34, 80), ss(-.004, -.010, d) * core)
    # 裂け目も外周と同じ色で縁を切り、反った面の内側に細い照り返しを作る。
    h = .0046
    _, _, grid = membrane(h)
    d = ndimage.map_coordinates(grid, [(u - .07) / h, (v - .43) / h], order=1)
    w = mix(w, rgb(134, 104, 162), .32 * line(d - .017, .004, .004))
    edge = np.maximum(ss(.012, .003, d), ss(.61, .24, np.abs(N[:, 1])))
    return mix(w, rgb(31, 18, 47), .91 * edge)


def tip_paint(P, N, C):
    x, y, z = ((P - FISH) @ FISH_ROT).T
    nx, ny, nz = (N @ FISH_ROT).T
    c = mix(rgb(22, 20, 25), rgb(68, 65, 74), ss(-.15, .53, nz))
    c = mix(c, rgb(149, 142, 152), .69 * line(nz + nx * .44 - .94, .09, .06))
    c = mix(c, rgb(171, 164, 171), .75 * line(y, .030, .023) * ss(.036, .13, x))
    # 吊り下げられた頭の口元を弧状の歯列で囲う。
    lip = z + .061 - 1.49 * (x - .156) ** 2
    m = ss(-.011, .030, x)
    m *= ss(.088, .014, y)
    c = mix(c, rgb(14, 12, 16), m * line(lip, .028, .004))
    tooth = ((x + y * .22) * 31) % 1.
    c = mix(c, rgb(244, 231, 205), m * line(lip, .020) * ss(.46, .27, np.abs(tooth - .5) - lip * 10))
    for d in (.090, .128, .166):
        groove = line(x - d - .22 * (z - .02), .004, .003)
        c = mix(c, rgb(24, 21, 31), .83 * groove * ss(.009, .044, z) * ss(.028, -.017, y))
    # 滑らかな背面には短い銀色の光を残す。
    c = mix(c, rgb(139, 137, 147), .76 * line(z - .058 + .19 * x, .006) *
            ss(.018, .056, y) * ss(.075, .030, np.abs(x - .041)))
    eye = np.hypot((x - .062) / .029, (z - .016 - .36 * (.061 - x)) / .011)
    c = mix(c, rgb(10, 9, 14), ss(1.68, 1.02, eye))
    return mix(c, rgb(218, 213, 203), ss(.91, .44, eye))


INK = rgb(38, 34, 35)
HIGH = rgb(210, 208, 198)


def slot(c, u, v, width, height, fill, bevel=.005):
    d = np.maximum(np.abs(u) - width, np.abs(v) - height)
    c = mix(c, HIGH, .80 * line(d - bevel * 1.4, .003) * ss(.001, -.006, v))
    c = mix(c, INK, ss(bevel + .002, bevel - .002, d))
    return mix(c, fill, ss(.0015, -.002, d))


def rivet(c, u, v, r=.010):
    d = np.hypot(u, v)
    c = mix(c, INK, ss(r + .005, r, d))
    return mix(c, mix(rgb(120, 100, 62), rgb(248, 215, 124), ss(-r * .6, r * .5, v)),
               ss(r, r - .004, d))


def vent(c, u, v, w, h, count=3, red=False):
    # 凹んだ台座の内側に、傾いた放熱板を重ねる。
    d = np.maximum(np.abs(u) - w, np.abs(v) - h)
    frame = mix(rgb(77, 74, 72), HIGH, ss(.25, -.71, v / h))
    c = mix(c, frame, line(d - .009, .010))
    c = mix(c, INK, line(d - .018, .0035))
    f = ((v + h) * count / (2 * h)) % 1.
    louvre = mix(rgb(72, 72, 74), rgb(192, 192, 186), ss(.14, .62, f))
    if red:
        louvre = mix(rgb(103, 19, 16), rgb(219, 44, 30), ss(.14, .65, f))
    louvre = mix(louvre, INK, .92 * ss(.68, 1., f))
    return slot(c, u, v, w, h, louvre)


def plating(part, P, N, C):
    x, y, z = P.T
    nx, ny, nz = N.T
    c = C
    if part == 'chestplate':
        outer = np.maximum.reduce([.020 - x, x - .201, z - 1.286 - .296 * x,
                                   1.224 - z - .211 * x, x * .76 + z * .10 - .278,
                                   .988 + x * 1.13 - z])
        upper = mix(c, rgb(64, 61, 60), .94 * ss(-.002, .004, outer))
        upper = mix(upper, HIGH, .76 * line(outer + .011, .004) * ss(.07, .123, x))
        for q in (1.240, 1.286):
            upper = slot(upper, x - .187, z - q - .35 * (x - .164), .028, .006, rgb(124, 120, 117))
        lower = mix(c, rgb(68, 65, 64), ss(-.005, .003, np.maximum(x - .033 - .217 * (z - 1.055), 1.056 - z)))
        lower = mix(lower, HIGH, .76 * line(x - .024 - .22 * (z - 1.055), .005))
        for q in (1.087, 1.115, 1.143):
            lower = mix(lower, INK, .85 * line(z - q - .46 * (x - .034), .003) * ss(.024, .047, x))
        c = mix(lower, upper, ss(1.198, 1.213, z + .216 * x))
        return mix(c, INK, .83 * line(z - 1.199 + .216 * x, .005) * ss(.103, .069, x))
    if part == 'collar':
        f = collar_phase(y, z)
        c = mix(c, rgb(86, 82, 79), .84 * ss(.05, .39, f))
        c = mix(c, HIGH, .55 * line(x - .026, .008))
        return mix(c, INK, .92 * ss(.33, .46, f))
    if part == 'pipes':
        c = mix(c, rgb(76, 73, 72), .47 * ss(.38, -.1, nz))
        c = mix(c, HIGH, .70 * line(nz - .43, .10, .06))
        return mix(c, INK, .95 * line(pipe_joint(x, y), .16, .085))
    if part == 'spineplate':
        d = x - .055 - .019 * np.sin((z - 1.087) * 22.)
        c = mix(c, rgb(73, 71, 69), .85 * ss(.013, .036, -d))
        c = mix(c, HIGH, .81 * line(d - .012, .006))
        c = mix(c, INK, .91 * line(d, .006))
        c = mix(c, rgb(71, 64, 61), .74 * ss(.28, -.01, ny))
        v = z - 1.138 + .094 * (x - .127)
        c = vent(c, x - .122, v, .028 + .12 * v, .036)
        c = rivet(c, x - .147, z - 1.205, .006)
        c = vent(c, x, z - 1.064, .028 + .117 * (z - 1.048), .052)
        c = vent(c, x, z - 1.362, .018 + .063 * (z - 1.344), .022, red=True)
        c = slot(c, x, z - 1.210, .016, .015, rgb(73, 69, 66))
        for q in (1.274, 1.302):
            c = mix(c, INK, .85 * line(z - q + .25 * x, .004) * ss(.067, .052, x))
        # 翼の受けは、鉄の枠の内側に縁のある橙の差し口。
        r = np.hypot((x - .146 + .138 * (z - 1.310)) / .063, (z - 1.312) / .109)
        ring = mix(rgb(173, 69, 27), rgb(239, 126, 38), ss(.7, .94, r))
        ring = mix(ring, rgb(89, 42, 43), line(r - .82, .074, .02))
        ring = mix(ring, rgb(66, 47, 67), ss(.73, .6, r))
        c = mix(c, INK, ss(1.09, .995, r) * ss(.214, .248, y))
        return mix(c, ring, ss(.97, .90, r) * ss(.214, .248, y))
    if part == 'pauldron':
        # 肩の外周に同心円の段と留め鋲。前の矩形灯と上腕の二点灯。
        u, v, w = ((P - [.302, -.029, 1.362]) @ rot(0, -26)).T
        radius = np.hypot(v - .014, w)
        cap = mix(c, rgb(91, 89, 87), .86 * line(radius - .092, .021))
        for r in (.073, .120):
            cap = mix(cap, INK, line(radius - r, .005))
            cap = mix(cap, HIGH, .8 * line(radius - r + .010, .003))
        for t in np.linspace(0, 2 * np.pi, 8, endpoint=False):
            cap = rivet(cap, v - .014 - .098 * np.sin(t), w - .098 * np.cos(t), .006)
        c = mix(c, cap, ss(.096, .124, u))
        c = mix(c, INK, .91 * line(u - .102, .006) * ss(1.164, 1.285, z))
        red = slot(c, u + .026, w - .079, .055, .014, rgb(208, 35, 23), .009)
        c = mix(c, red, ss(-.042, -.127, y))
        for r in (-.080, -.109):
            c = slot(c, u, w - r, .066, .006, rgb(62, 61, 63))
        under = slot(c, u, w + .173, .026, .058, rgb(54, 51, 50), .006)
        for q in (-.152, -.193):
            under = rivet(under, u, w - q, .010)
        under = mix(under, INK, .84 * line(w + .254, .008))
        return mix(c, under, ss(-.126, -.134, w))
    if part == 'gauntlet':
        v = P - ELBOW
        h = v @ AXIS
        u = np.arctan2(v[:, 0] - h * AXIS[0], -v[:, 1] + h * AXIS[1])
        f = np.abs(np.sin(u))
        c = mix(c, HIGH, .83 * line(f - .39, .061, .027))
        for h0 in (.052, .207, .274, .326):
            c = mix(c, INK, .95 * line(h - h0, .005))
            c = mix(c, HIGH, .85 * line(h - h0 - .009, .004))
        for q in (.102, .139, .176):
            c = slot(c, f - .759, h - q, .179, .005, rgb(74, 72, 71))
        c = rivet(c, .16 * (f - .730), h - .241, .011)
        return slot(c, f, h - .343, .192, .012, rgb(116, 113, 109))
    if part == 'knives':
        c = mix(c, rgb(79, 76, 74), .87 * ss(.14, .28, nx - .21 * nz))
        c = mix(c, HIGH, .82 * line(nx + .445, .127, .072))
        return mix(c, INK, .66 * ss(.7, .92, np.abs(nx)))
    return c

