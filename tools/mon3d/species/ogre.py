"""キジン。金の乱れ髪と二本角、白い毛皮の胴着と腰巻き、右手に木の団扇。"""
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator
import human as H
from sculpt import Part, Blade, rot, spline, smoothstep as ss

NAME = 'ogre'
MOTION = 'brawler'
CRISP = True
EXTRA = {'bound': 1.55, 'glow': .46, 'dim': .63}
SHADE = (.66, .50, .49)
PALETTE = {
    'skin': (235, 80, 65), 'suit': (234, 76, 62), 'black': (64, 61, 66),
    'fur': (255, 244, 210), 'gold': (255, 223, 141), 'hair': (255, 201, 119),
    'horn': (60, 65, 95), 'wood': (193, 136, 81),
    'honey': (205, 111, 45), 'sheen': (255, 254, 217),
}

# brawler の構えでは肩から外へ腕が開き、肘から先が前へ来る。
HIP = (.092, .022, .873)
KNEE = (.190, -.012, .508)
ANKLE = (.301, .034, .114)
SHOULDER = (.176, .018, 1.366)
ELBOW = (.230, .047, 1.065)
WRIST = (.270, -.008, .722)
GRIP = np.array([.261, -.175, .537])
BONES = {
    'hips': (None, (0, .020, .866), (0, .020, .950)),
    'spine': ('hips', (0, .020, .969), (0, .018, 1.131)),
    'chest': ('spine', (0, .018, 1.131), (0, .020, 1.360)),
    'neck': ('chest', (0, .018, 1.393), (0, .0, 1.494)),
    'head': ('neck', (0, .0, 1.498), (0, -.01, 1.817)),
    'thighL': ('hips', HIP, KNEE),
    'shinL': ('thighL', KNEE, ANKLE),
    'footL': ('shinL', ANKLE, (.355, -.112, .036)),
    'clavL': ('chest', (.044, .018, 1.368), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW),
    'foreL': ('armL', ELBOW, WRIST),
    'handL': ('foreL', WRIST, tuple(GRIP)),
    'hair1': ('head', (0, .159, 1.553), (0, .214, 1.294)),
    'hair2': ('hair1', (0, .214, 1.294), (0, .243, 1.008)),
    'skirtL': ('hips', (.062, .025, .956), (.121, .017, .764)),
    'toolL': ('handL', tuple(GRIP), (.480, -.399, .083)),
}
BONE_R = {**H.BONE_R, 'hips': .124, 'skirt': .084, 'spine': .107, 'chest': .132,
          'thigh': .114, 'shin': .086, 'foot': .070, 'clav': .075, 'arm': .077,
          'fore': .108, 'hand': .134, 'head': .18, 'hair1': .163, 'hair2': .161}
TEXEL = {'head': 3.58, 'body': 1.31, 'arm': 1.21, 'bang': 1.18, 'horn': 1.3,
         'mane': 1.01, 'curl': .92, 'cap': .87, 'club': .84, 'collar': .88, 'wrap': 1.05}


class Solid(Part):
    """単色の下地に部位ごとの座標で模様を描く。"""
    def __init__(self, name, mat, tris, step, bones=None, **kw):
        super().__init__(name, voxel=step, tris=tris, **kw)
        self.mat = mat
        self.bones = bones

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index(self.mat)] = 1
        return w


def body():
    b = Solid('body', 'suit', 1560, .006, ['hips', 'spine', 'chest', 'neck', 'clav', 'thigh', 'shin', 'foot'])
    # 肩から腰までを一続きの厚手の胴着に。胸も背中も左右を分けず、ゆるく丸める。
    b.chain([(0, .022, .896, .119), (0, .012, .979, .131),
             (0, .012, 1.099, .122), (0, .013, 1.235, .131),
             (0, .018, 1.338, .113)], k=.018)
    b.ball((0, .010, 1.270), (.157, .132, .164), k=.031)
    b.cone((.047, .015, 1.379), (.172, .018, 1.364), .064, .058, k=.034, mirror=True)
    b.chain([(0, .019, 1.359, .060), (0, .010, 1.460, .049),
             (0, .003, 1.541, .052)], k=.027)
    b.ball((0, .019, .908), (.183, .120, .106), k=.032)
    b.chain([(*HIP, .099), (.115, .012, .782, .102), (.144, -.004, .667, .095),
             (.171, -.012, .566, .074), (*KNEE, .070),
             (.212, .018, .399, .084), (.253, .046, .264, .071),
             (.296, .040, .142, .053), (.308, .025, .073, .055)],
            n=4, k=.017, mirror=True)
    b.ball((.215, .046, .376), (.084, .082, .139), rot(-10, -15), k=.020, mirror=True)
    b.ball((.321, -.022, .056), (.074, .116, .057), rot(9, 0, 18), k=.018, mirror=True)
    for i in (-1, 0, 1):
        b.ball((.352 + .045*i, -.122 + .016*i, .039), (.034, .057 - .004*i, .039),
               rot(2, 0, 20), k=.008, mirror=True)
    b.ball((0, 0, .570), (.048, .21, .261), k=.012, cut=True)
    b.box((0, 0, -.1), (.6, .3, .10), round=.002, k=.003, cut=True)
    return b


class Wrap(Solid):
    """腰から腿まで一枚で覆う毛皮。裾は内側へ折り返し、両脚の通る空間を残す。"""
    def __init__(self):
        super().__init__('wrap', 'fur', 550, .0015, ['hips', 'skirt', 'thigh', 'spine'])

    def mesh(self, half=False):
        a = np.linspace(0, np.pi, 121)
        # 長短の房が交互に並ぶ。外へ反った毛先は、谷でも腿の付け根より下に。
        t = 10*a/np.pi
        tip = H.zig(t)**1.55
        end = .778 - tip*(.081 + .017*np.cos(10*a) - .013*np.cos(6*a)) - .009*np.cos(4*a)
        fold = .007*np.cos(2*np.pi*t) + .003*np.cos(8*a)
        a += .042*np.sin(5*a) + .023*np.sin(9*a)
        # 高さ・幅・厚み・毛束の起伏。上端と内側は胴着に重ねて閉じる。
        rings = [
            (1.030, .091, .087, 0),
            (1.063, .131, .125, 0),
            (1.028, .161, .142, .12),
            (.969, .193, .154, .28),
            (.887, .223, .165, .54),
            (.812, .241, .170, .91),
            (.49*end+.402, .247, .171, 1.1),
            (end, .240+.021*tip, .163+.019*tip, 1.0),
            (end+.011, .228+.015*tip, .149+.014*tip, .78),
            (.815, .217, .138, .35),
            (.920, .172, .119, .10),
        ]
        loops = []
        for z, rx, ry, w in rings:
            angle = a + w*.072*np.sin(2*a)
            loops.append(np.column_stack(((rx+w*fold)*np.sin(angle),
                                          .013-(ry+w*fold)*np.cos(angle),
                                          np.broadcast_to(z, a.shape))))
        # 毛並みと法線を焼くため、腰から裾までの曲面を滑らかに補間する。
        n = len(loops)
        curve = PchipInterpolator(np.arange(-1, n+2), [loops[-1], *loops, *loops[:2]])
        surface = curve(np.arange(0, n, .125))
        ids = np.arange(len(surface)*len(a)).reshape(len(surface), -1)
        next_ids = np.roll(ids, -1, axis=0)
        i, j = ids[:, :-1].ravel(), ids[:, 1:].ravel()
        k, l = next_ids[:, :-1].ravel(), next_ids[:, 1:].ravel()
        return np.vstack(surface), np.vstack((np.c_[i, k, l], np.c_[i, l, j]))


def arms():
    a = Solid('arm', 'suit', 1600, .0058, ['clav', 'arm', 'fore', 'hand'])
    a.chain([(.159, .018, 1.373, .060), (.185, .021, 1.340, .067),
             (.202, .030, 1.253, .063), (.219, .042, 1.147, .074),
             (*ELBOW, .059), (.247, .051, .950, .077),
             (.263, .027, .836, .105), (*WRIST, .119),
             (.268, -.060, .596, .130), (.264, -.075, .505, .114)],
            n=4, k=.012, mirror=True)
    # 拳の丸み。四指は柄の下に巻き、親指は手前を回る。
    for i in range(4):
        t = i - 1.5
        x, y = .266 + .052*t, -.086 + .010*t
        z = .449 + .015*t*t - .005*t
        a.chain([(x+.029, y+.042, .552, .049), (x+.008, y+.029, z, .048),
                 (x-.013, y-.023, z-.020, .046), (x-.033, y-.087, z+.028, .036)],
                n=3, k=.005, mirror=True)
    a.chain([(.235, -.141, .611, .069), (.202, -.198, .555, .056),
             (.175, -.220, .503, .038), (.165, -.203, .477, .012)],
            n=4, k=.011, mirror=True)
    # 肘まわりの毛先。正面に見える谷と、外側へ反った毛先をずらす。
    for i in range(7):
        u = i*2*np.pi/7 - 1.25
        c, s = np.cos(u), np.sin(u)
        lo = (.882, .827, .892, .862, .909, .836, .868)[i]
        a.add(Blade((.239+.050*c, .056+.050*s, 1.018),
                    (.265+.122*c, .046+.125*s, lo), .036, .003, .022, .003, (c, s, 0)),
              k=.010, mirror=True)
    return a


def collar():
    p = Solid('collar', 'fur', 380, .0048, ['neck', 'clav', 'chest'])
    # 鎖骨から外へ流れる短い毛
    for a, b, w in [
        ((.089, -.048, 1.402), (.014, -.118, 1.353), .030),
        ((.101, -.060, 1.399), (.063, -.114, 1.330), .025),
        ((.067, -.045, 1.410), (.145, -.091, 1.360), .028),
        ((.107, -.041, 1.407), (.198, -.069, 1.371), .028),
        ((.073, .007, 1.426), (.191, -.036, 1.408), .027),
        ((.079, .049, 1.419), (.209, .063, 1.354), .033),
        ((.083, .018, 1.415), (.048, -.015, 1.465), .025),
    ]:
        lift = np.array([0, 0, .028])
        p.add(Blade(a+lift, b+lift, w, .002, w*.82, .002, (0, -1, .34)), k=.008, mirror=True)
    return p


def head():
    p = Solid('head', 'skin', 570, .0030, bone='head')
    p.ball((0, -.002, 1.705), (.158, .153, .169))
    p.ball((0, -.056, 1.616), (.141, .113, .097), k=.055)
    p.ball((0, -.096, 1.555), (.086, .066, .047), k=.026)
    p.ball((0, -.107, 1.522), (.026, .034, .022), k=.043)
    p.ball((0, -.171, 1.600), (.007, .006, .006), k=.010)
    # 目の高さに小さく飛び出す耳。内側のくぼみは前を向く。
    p.add(Blade((.126, -.028, 1.585), (.258, -.023, 1.609), .044, .003,
                .026, .003, (0, -1, 0)), k=.008, mirror=True)
    p.ball((.197, -.046, 1.600), (.046, .014, .014), rot(0, -9, 9),
           k=.004, cut=True, mirror=True)
    p.box((0, .510, 1.66), (1, .44, 1), round=.001, k=.005, cut=True)
    return p


def horns():
    h = Solid('horn', 'horn', 276, .0034, bone='head')
    h.chain([(.088, -.121, 1.755, .034), (.103, -.161, 1.795, .047),
             (.123, -.168, 1.875, .040), (.142, -.163, 1.974, .026),
             (.151, -.145, 2.052, .002)], k=.002, mirror=True)
    return h


def crown():
    p = Solid('cap', 'hair', 368, .0064, ['head', 'hair1'])
    p.ball((0, .022, 1.719), (.189, .188, .187))
    p.ball((.042, -.018, 1.856), (.092, .114, .061), rot(0, 7, 0), k=.021, mirror=True)
    p.ball((0, .103, 1.573), (.203, .139, .207), k=.042)
    p.ball((0, -.190, 1.612), (.176, .179, .176), k=.009, cut=True)
    p.ball((0, .173, 1.421), (.225, .108, .210), k=.038)
    return p


class Locks(Solid):
    """毛束を中心線に沿う楕円の輪で作る。各点は x, y, z, 横幅, 厚み（半径）。"""
    def __init__(self, name, tris, **kw):
        super().__init__(name, 'hair', tris, .0024, **kw)
        self.curves = []

    def lock(self, *rows, normal=(0, 1, 0), center=False):
        self.curves.append((spline(rows, 7), np.array(normal), center))

    def material_weights(self, P, names):
        # 束ごとに記録した幅方向 u と、根元からの距離 t で金髪の筋を描く。
        # 隣り合う毛束で明暗の筋を少しずつずらす。
        dist, ids = self.tree.query(P, k=5)
        w = 1/(dist+.0003)**1.7
        vals = self.uvs[ids]
        w *= vals[:, :, 2] == vals[:, 0:1, 2]
        u, t, seed = (np.sum(vals*w[:, :, None], 1)/w.sum(1)[:, None]).T
        s = u + .055*np.sin(t*6+seed)
        ridge = ss(.205, .02, abs(s+.21)) + .46*ss(.105, .01, abs(s+.53))
        edge = ss(.46, .93, abs(u)) + .72*ss(.142, .037, abs(s-.32))
        gloss = .18 + .47*ss(.10, .33, t)*ss(.86, .48, t)
        light = np.minimum(.86, gloss*ridge+.23*ss(.072, .014, abs(s+.73)))
        shade = .33*edge + .16*ss(.086, .01, abs(s-.61))
        w = np.zeros((len(P), len(names)))
        w[:, names.index('hair')] = 1-shade-light
        w[:, names.index('honey')] = shade
        w[:, names.index('sheen')] = light
        return w

    def mesh(self, half=False):
        vertices, faces, coords, offset = [], [], [], 0
        for seed, (line, normal, center) in enumerate(self.curves):
            d = np.gradient(line[:, :3], axis=0)
            d /= np.linalg.norm(d, axis=1)[:, None]
            side = np.cross(normal, d)
            side /= np.linalg.norm(side, axis=1)[:, None]
            thick = np.cross(d, side)
            # 中央の束だけ半周で切り、左右をぴったりつなぐ。
            angle = np.linspace(np.pi/2, 1.5*np.pi, 19) if center else np.arange(36)*np.pi/18
            ring = (line[:, None, :3] +
                    (line[:, 3:4].clip(.001)*side)[:, None, :] * np.cos(angle)[None, :, None] +
                    (line[:, 4:5].clip(.001)*thick)[:, None, :] * np.sin(angle)[None, :, None])
            u, t = np.meshgrid(np.cos(angle), np.linspace(0, 1, len(line)))
            coords.append(np.c_[u.ravel(), t.ravel(), np.full(t.size, seed)])
            ids = np.arange(len(angle)*len(line)).reshape(len(line), -1) + offset
            idx = ids if center else np.c_[ids, ids[:, 0]]
            a, b = idx[:-1, :-1].ravel(), idx[:-1, 1:].ravel()
            c, e = idx[1:, 1:].ravel(), idx[1:, :-1].ravel()
            faces += [np.c_[a, b, c], np.c_[a, c, e]]
            vertices.append(ring.reshape(-1, 3))
            offset += ids.size
            for j, rim in ((0, idx[0, ::-1]), (-1, idx[-1])):
                vertices.append(line[[j], :3])
                coords.append([[0, float(j != 0), seed]])
                faces.append(np.c_[rim[:-1], rim[1:], np.full(len(rim)-1, offset)])
                offset += 1
        vertices = np.vstack(vertices)
        self.uvs, self.tree = np.vstack(coords), cKDTree(vertices)
        return vertices, np.vstack(faces)


def bangs():
    # 中央の前髪は左右非対称。角の内側から片方の眉へ流れる。
    p = Locks('bang', 300, only=True, bone='head')
    p.lock((.011, -.031, 1.900, .023, .012), (-.025, -.136, 1.851, .043, .023),
           (-.034, -.195, 1.761, .050, .032), (-.020, -.207, 1.696, .032, .019),
           (.000, -.206, 1.660, .015, .013),
           (.022, -.198, 1.637, .001, .001))
    p.lock((.009, -.042, 1.898, .018, .011), (.022, -.155, 1.827, .034, .022),
           (.022, -.196, 1.736, .035, .022), (.052, -.184, 1.658, .002, .002))
    p.lock((.0, -.098, 1.851, .021, .010), (.027, -.190, 1.780, .032, .019),
           (.075, -.184, 1.702, .002, .002))
    p.lock((-.018, -.109, 1.854, .023, .014), (-.059, -.182, 1.772, .028, .023),
           (-.043, -.188, 1.648, .001, .001))
    return p


def mane():
    p = Locks('mane', 2160, bones=['head', 'hair1', 'hair2'])
    # 頬の両脇。目尻と耳の間を通り、顎に向けて細く巻き込む。
    p.lock((.062, -.070, 1.874, .034, .020), (.129, -.120, 1.766, .043, .034),
           (.176, -.119, 1.636, .038, .031), (.149, -.127, 1.546, .029, .022),
           (.084, -.141, 1.491, .001, .001), normal=(.58, -.90, 0))
    p.lock((.087, -.068, 1.838, .035, .020), (.160, -.089, 1.707, .047, .038),
           (.185, -.085, 1.592, .027, .020), (.198, -.096, 1.558, .002, .002))
    # 側頭部の短い外はね
    p.lock((.044, .020, 1.881, .026, .023), (.125, .000, 1.828, .042, .041),
           (.193, -.017, 1.768, .034, .031), (.243, -.023, 1.754, .013, .016),
           (.286, -.016, 1.767, .001, .001))
    p.lock((.108, .007, 1.810, .047, .046), (.184, .012, 1.744, .056, .050),
           (.228, .006, 1.690, .036, .032), (.271, .002, 1.670, .016, .018),
           (.312, -.001, 1.678, .001, .001))
    p.lock((.117, .059, 1.780, .041, .045), (.197, .084, 1.649, .058, .058),
           (.274, .059, 1.580, .034, .030), (.327, .028, 1.543, .019, .018),
           (.348, .013, 1.506, .012, .009), (.339, .002, 1.482, .001, .001))
    # 肩から背中の表にかかる、上向きと下向きの大きなうねり
    p.lock((.100, .080, 1.780, .040, .045), (.153, .106, 1.630, .074, .064),
           (.214, .081, 1.497, .065, .050), (.293, .062, 1.406, .043, .036),
           (.357, .058, 1.410, .022, .017),
           (.401, .052, 1.445, .001, .001))
    p.lock((.145, .100, 1.572, .057, .054), (.222, .153, 1.456, .082, .070),
           (.319, .108, 1.381, .039, .045), (.371, .086, 1.344, .019, .017),
           (.384, .072, 1.287, .002, .002))
    p.lock((.089, .176, 1.583, .074, .053), (.193, .177, 1.434, .097, .085),
           (.248, .149, 1.318, .090, .072), (.305, .135, 1.219, .049, .040),
           (.361, .126, 1.213, .023, .019),
           (.414, .104, 1.256, .002, .002))
    p.lock((.161, .176, 1.460, .063, .058), (.174, .164, 1.295, .087, .065),
           (.277, .151, 1.161, .049, .046), (.375, .123, 1.178, .002, .002))
    p.lock((.109, .159, 1.391, .061, .038), (.170, .167, 1.244, .092, .086),
           (.197, .170, 1.175, .060, .049), (.178, .090, 1.010, .002, .002))
    # 背面。上から順に面を重ねたS字の束。中央を最も長く残す。
    p.lock((.0, .135, 1.644, .085, .067), (.0, .201, 1.446, .139, .084),
           (.0, .236, 1.300, .141, .079), (.0, .241, 1.242, .080, .052),
           (.0, .217, 1.117, .002, .002), center=True)
    p.lock((.063, .177, 1.700, .039, .037), (.139, .228, 1.536, .081, .062),
           (.108, .240, 1.380, .099, .070), (.120, .249, 1.238, .059, .039),
           (.068, .248, 1.085, .002, .002))
    p.lock((.073, .097, 1.828, .048, .032), (.135, .188, 1.707, .073, .047),
           (.192, .230, 1.582, .071, .056), (.223, .238, 1.453, .044, .044),
           (.327, .251, 1.406, .002, .002), normal=(.45, 1, 0))
    p.lock((.024, .050, 1.877, .017, .020), (.062, .178, 1.813, .058, .042),
           (.100, .232, 1.677, .062, .045), (.177, .275, 1.607, .039, .035),
           (.255, .270, 1.580, .002, .002), normal=(.26, 1, .32))
    p.lock((.071, .146, 1.760, .030, .023), (.102, .236, 1.603, .060, .042),
           (.175, .291, 1.490, .069, .054), (.165, .310, 1.401, .052, .032),
           (.196, .317, 1.322, .044, .027), (.240, .309, 1.274, .025, .019),
           (.282, .287, 1.248, .002, .002))
    return p


def curls():
    # 分け目から斜めに落ちる束と、それぞれ異なる高さで返る毛先
    p = Locks('curl', 394, bones=['head', 'hair1', 'hair2'], only=True)
    p.lock((.012, .028, 1.901, .020, .017), (-.006, .171, 1.830, .067, .041),
           (-.033, .244, 1.695, .071, .052), (-.101, .295, 1.552, .069, .042),
           (-.088, .338, 1.460, .048, .031), (-.149, .355, 1.394, .002, .002))
    p.lock((.018, .142, 1.808, .042, .032), (.049, .251, 1.640, .070, .041),
           (.092, .306, 1.536, .066, .040), (.083, .341, 1.442, .055, .038),
           (.122, .346, 1.365, .034, .024), (.170, .359, 1.314, .002, .002))
    p.lock((-.035, .247, 1.628, .039, .029), (.007, .314, 1.454, .068, .043),
           (.020, .353, 1.357, .079, .040), (-.039, .337, 1.232, .060, .032),
           (-.082, .317, 1.055, .002, .002))
    p.lock((.021, .236, 1.477, .044, .022), (.113, .304, 1.372, .061, .042),
           (.137, .320, 1.275, .055, .031), (.213, .284, 1.171, .002, .002))
    return p


def unit(v):
    return np.asarray(v) / np.linalg.norm(v)


SHAFT = unit([.838, -.179, -.495])
HUB = GRIP + SHAFT*.116
LEAF = unit([.244, -.398, -.883])
SPAN = unit(np.cross(LEAF, [.35, 1, -.17]))
FACE = np.cross(SPAN, LEAF)


def fan():
    p = Solid('club', 'wood', 624, .0054, bone='tool', only='R')
    # 柄尻は奥へわずかに反らせ、握りから先だけ少しずつ平らにする。
    pommel = GRIP-SHAFT*.358+[0, -.065, -.038]
    p.chain([(*pommel, .042), (*(GRIP-SHAFT*.228+[0, -.027, -.010]), .030),
             (*GRIP, .034), (*HUB, .034)], k=.003)
    p.add(Blade(pommel+SHAFT*.061, pommel-SHAFT*.058, .034, .046, .032, .034, FACE), k=.004)
    # 木の葉は根元から放射状にずらし、柄と反対側を短く。
    for i, length in enumerate((.146, .186, .239, .300, .352, .413, .431, .466, .462, .409)):
        a = np.radians(-87+12.0*i)
        d = LEAF*np.cos(a)+SPAN*np.sin(a)
        end = HUB+d*length + FACE*(.002*(i-4)**2+.006*(i % 2))
        p.add(Blade(HUB, end, .018, length*.116, .020, .012, FACE), k=.002)
    for k in (-1, 1):
        p.add(Blade(HUB-SHAFT*.074, HUB+SHAFT*.298+LEAF*.059+FACE*(.047*k),
                    .058, .003, .025, .003, FACE), k=.003)
        p.add(Blade(HUB, HUB+SHAFT*.250+LEAF*.092+FACE*(.045*k),
                    .045, .002, .017, .002, FACE), k=.003)
    for reach, lift in ((.228, .083), (.107, .153)):
        p.add(Blade(HUB-SHAFT*.050, HUB+SHAFT*reach-LEAF*lift,
                    .047, .002, .022, .002, FACE), k=.002)
    return p


def parts():
    return [body(), Wrap(), arms(), collar(), head(), crown(), bangs(), mane(), curls(), horns(), fan()]


def sheets():
    return []


CHEST = 1.225         # 胸の毛皮の下の縁


def fleece_edge(a, level, tufts):
    u = tufts*a/np.pi + .13*np.sin(5*a)
    tip = H.zig(u)**1.24
    return level-(.060+.013*np.cos(tufts*a))*tip-.011*np.cos(8*a)-.010*H.zig(1.7*u+.16)


def displace(part, P, N):
    if part == 'body':
        x, y, z = P.T
        a = np.arctan2(x, .012-y)
        # 上着の毛先を腰巻きに被せる。陰影も同じ縁から付ける。
        h = z - fleece_edge(a, CHEST, 7)
        return .018*ss(-.005, .019, h)*ss(.105, .019, h)
    return np.zeros(len(P))


def rgb(r, g, b):
    return np.array([r, g, b])/255


COL, mix = H.mixer(PALETTE)


def face_paint(P, C):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    f = ss(-.048, -.077, y)
    C = mix(C, rgb(199, 49, 44), .52*ss(1.632, 1.718, z)*f)
    C = mix(C, rgb(152, 34, 38), .84*ss(.164, .185, x)*ss(.249, .224, x)*
            ss(.015, .008, np.abs(z-1.597-.17*(x-.193)))*ss(-.016, -.032, y))
    # 金の頬模様。外上がりの先端を二つに分ける。
    for sx, zz, h, slope in ((.082, 1.603, .013, -.40), (.108, 1.588, .007, .83)):
        u = (x-sx)/.038
        C = mix(C, rgb(255, 231, 157), ss(-.02, .06, u)*ss(1.12, .93, u)*f *
                ss(.0015, -.001, abs(z-zz-slope*(x-sx))-h*ss(-.04, .67, u)))
    # つり上がった上まぶたとほぼ水平な下まぶた
    u = (x-.073)/.044
    bot = 1.614 + .001*u + .011*u**2 + .015*np.maximum(u, 0)**4
    top = 1.650 + .013*u - .013*u*u
    ins = f*ss(-1.01, -.96, u)*ss(1.05, .97, u)*ss(.001, -.001, z-top)*ss(-.001, .001, z-bot)
    C = mix(C, rgb(255, 252, 250), ins)
    C = mix(C, rgb(177, 155, 172), .68*ins*ss(.012, .004, top-z))
    a, b = (x-.068)/.023, (z-1.633)/.023
    r = np.hypot(a, b)
    iris = ss(1.04, .95, r)*ins
    C = mix(C, rgb(255, 222, 50), iris)
    C = mix(C, rgb(153, 86, 9), iris*ss(-.39, .67, b))
    C = mix(C, rgb(96, 56, 16), .89*iris*ss(.79, .995, r))
    C = mix(C, rgb(255, 251, 173), .9*iris*ss(1., .65, np.hypot(a/.56, (b+.55)/.22)))
    C = mix(C, rgb(47, 24, 19), iris*ss(1.12, .85, np.hypot(a/.22, (b-.10)/.32)))
    C = mix(C, np.ones(3), iris*ss(1.05, .79, np.hypot((a+.27)/.20, (b-.28)/.21)))
    lash = rgb(34, 13, 21)
    t = .0056 + .0028*u
    C = mix(C, lash, f*ss(-1.10, -.92, u)*ss(1.4, .95, u)*
            ss(.001, -.001, abs(z-top-t*.64)-t))
    wing = abs(z-1.656-.013*(u-1))-.008*ss(1.37, .94, u)
    C = mix(C, lash, f*ss(.0015, -.0015, wing)*ss(.65, .85, u)*ss(1.36, 1.29, u))
    C = mix(C, lash, .8*f*ss(.28, .88, u)*ss(1.04, .94, u)*ss(.003, .0009, abs(z-bot)))
    C = mix(C, rgb(79, 25, 23), f*ss(.017, .034, x)*ss(.122, .096, x)*
            ss(.0012, -.0012, abs(z-1.683-.505*(x-.075))-.0048+.003*u))
    C = mix(C, rgb(156, 40, 41), f*ss(.0031, .0012, abs(z-1.550+10*x*x))*ss(.029, .021, x))
    C = mix(C, rgb(168, 49, 37), .87*f*ss(.005, .002, np.hypot(x, z-1.586)))
    return mix(C, rgb(255, 185, 121), .72*f*ss(.004, .001, np.hypot(x, z-1.599)))


def dark(C, m, P, N, noise):
    C = mix(C, COL['black'], m)
    C = mix(C, rgb(98, 94, 101), m*(.35*ss(.23, .74, N[:, 2]) +
                                    .10*ss(.53, .71, noise(P*[12, 12, 6]))))
    return mix(C, rgb(43, 39, 47), m*.57*ss(-.28, -.88, N[:, 2]))


def fur(C, m, P, N, noise):
    C = mix(C, COL['fur'], m)
    g = noise(P*[53, 50, 12])
    C = mix(C, rgb(229, 179, 104), m*(.21*ss(.46, .65, g)+.33*ss(.16, -.85, N[:, 2])))
    return mix(C, rgb(255, 254, 236), m*ss(.52, .28, g)*.66)


def body_paint(P, N, C, noise):
    x, y, z = P.T
    front = ss(.069, -.026, y)
    # 墨色の脚。太腿を一周する山形と表裏それぞれ三つの菱形
    cx = np.interp(z, [.50, .66, .77, .86], [.19, .144, .116, .095])
    a = np.arctan2(x-cx, np.abs(y-.005))
    e = np.interp(a, [-1.58, -1., -.59, -.07, .17, .35, 1., 1.58],
                  [.670, .644, .65, .739, .827, .794, .729, .841])
    C = dark(C, ss(.003, -.003, z-e), P, N, noise)
    # 膝、すねの外側、足指の溝に墨色の陰を置く。
    knee = np.hypot((x-.184)/.026, (z-.499)/.030) + .34*ss(.509, .480, z)
    C = mix(C, rgb(38, 35, 40), .49*ss(1.07, .68, knee)*front)
    C = mix(C, rgb(91, 85, 94), .50*ss(.13, .06, abs(z-.37))*ss(.13, .03, x-.21)*ss(-.15, -.65, N[:, 1]))
    for sign in (-1, 1):
        groove = abs(x-.352-.023*sign-.04*(.13+y)+.014*ss(.04, .09, z))
        C = mix(C, rgb(35, 31, 38), ss(.006, .001, groove)*ss(-.119, -.164, y)*ss(.094, .051, z))
    for u, h, w, v in ((-.390, .699, .255, .070), (.41, .684, .145, .037),
                       (.073, .628, .123, .033)):
        # 菱形の軸を腿の傾きに合わせる。背中側は金色を深く。
        t = (a-u-.72*(z-h)-.11*(1-front))/(w*(1.49-.49*front))
        q = np.abs(t)+np.abs((z-h)/v)
        C = mix(C, rgb(251, 206, 119), ss(1.05, .93, q))
        C = mix(C, rgb(255, 245, 192), ss(1.05, .93, q)*ss(.27, -.12, t+.14)*(.47+.53*front))
    # 腰巻きの内側も同じ白い毛皮でつなぐ。首だけを赤く残す。
    az = np.arctan2(x, .012-y)
    neck = ss(.003, -.003, z-1.399-.15*x-.012*H.zig(az*3.2))
    coat = neck*np.maximum(ss(-.003, .003, z-fleece_edge(az, CHEST, 7)), ss(.780, .799, z)*ss(1.075, 1.065, z))
    # おなか。割れた腹筋の浅い陰
    belly = ss(1.05, 1.08, z)*ss(1.24, 1.21, z)*front
    C = mix(C, rgb(158, 38, 34), belly*(.42*ss(.012, .002, abs(x)) + .30*ss(.010, .002, abs(abs(x)-.078-.10*(z-1.12)))*ss(.12, .07, x)))
    C = fur(C, coat, P, N, noise)
    C = fleece(C, coat, az, z, CHEST, 7)
    C = mix(C, rgb(255, 254, 239), .45*coat*ss(1.089, 1.250, z))
    # 襟から下ろす毛流れ。房の先だけに柔らかい陰を付ける。
    strand = H.zig(az*2.2+.21*np.sin(4*az)+.31*z)
    tuft = z-1.270+.065*strand**1.32+.024*np.cos(5*az)+.019*H.zig(az*4+z)
    C = mix(C, rgb(229, 180, 101), .44*coat*ss(.043, .003, abs(tuft+.008)))
    C = mix(C, rgb(255, 255, 247), .85*coat*ss(.039, .003, abs(tuft-.018)))
    C = mix(C, rgb(204, 149, 84), .38*coat*ss(1.310, 1.414, z+.022*H.zig(3*az)))
    C = mix(C, rgb(152, 39, 32), .81*ss(1.375, 1.47, z)*(1-neck))
    return mix(C, COL['gold'], ss(.008, .003, abs(z-1.421-.46*x))*ss(.071, .047, x))


def fleece(C, m, a, z, level, tufts):
    # 毛先の陰と、その上に重なる明るい房。背面まで同じ高さでつなぐ。
    u = tufts*a/np.pi + .13*np.sin(5*a)
    edge = fleece_edge(a, level, tufts)
    C = mix(C, rgb(192, 136, 70), (.58+.14*np.cos(12*a))*m*ss(.053, .001, abs(z-edge+.009)))
    C = mix(C, rgb(255, 254, 235), .83*m*ss(.044, .003, abs(z-edge-.018)))
    h = edge+.080+.029*H.zig(u*1.7+.26)
    return mix(C, rgb(244, 210, 147), .42*m*ss(.037, .002, abs(z-h)))


def wrap_paint(P, N, C, noise):
    x, y, z = P.T
    a = np.arctan2(x, (.013-y)*1.4)
    m = np.ones(len(z))
    C = fur(C, m, P, N, noise)
    wave = np.cos(20*a - 1.13*np.sin(2*a) - .77*np.sin(5*a) - .31*np.sin(9*a))
    C = mix(C, rgb(213, 162, 93), .36*ss(.18, -.95, wave)*ss(.966, .753, z))
    C = mix(C, rgb(255, 255, 241), .70*ss(.0, .90, wave)*ss(.984, .747, z))
    C = fleece(C, m, a, z, .931, 9)
    C = mix(C, rgb(186, 131, 66), .61*ss(.970, 1.065, z+.009*H.zig(a*4)))
    return mix(C, rgb(222, 174, 109), .56*ss(.786, .666, z+.018*H.zig(a*4.6)))


def arm_paint(P, N, C, noise):
    x, y, z = P.T
    cx = np.interp(z, [.61, .844, 1.06, 1.35], [.268, .265, .230, .175])
    cy = np.interp(z, [.61, .72, .84, 1.05], [-.064, -.008, .030, .052])
    a = np.arctan2(x-cx, abs(y-cy))
    back = ss(-.04, .044, y-cy)
    e = z+.038*ss(.67, .91, z)*H.zig(a*1.76) + .002*np.sin(a) - .125*back
    C = dark(C, ss(.855, .698, e), P, N, noise)
    # 手首から肘に向かう炎状の縁取り
    hem = .876+.104*H.zig(1.28*a+.28)-.066*np.sin(a)
    upper = .988+.098*H.zig(1.42*a-.05)-.077*np.sin(a)
    m = ss(.004, -.004, z-upper)*ss(-.004, .004, z-hem)
    chevron = .849-.056*np.abs((a-.36)/.25)
    flash = ss(.026, .018, abs(z-chevron))*ss(.44, .33, abs(a-.36))
    shoulder = ss(.004, -.004, .015-.82*(x-cx)+.52*(1.34-z)+.028*H.zig(y*23))
    shoulder *= ss(1.427, 1.382, z)*ss(1.255, 1.277, z)
    C = fur(C, np.maximum.reduce([m, flash, shoulder]), P, N, noise)
    C = mix(C, rgb(255, 208, 98), .61*m*back+.46*flash+.32*shoulder+.57*m*ss(.095, .0, z-hem))
    C = mix(C, rgb(213, 153, 63), .60*m*back*ss(.155, .015, z-hem))
    C = mix(C, rgb(225, 165, 83), .47*flash*back)
    for center in (1.199, 1.250):
        g = z-center-.25*(x-cx)+.23*(y-.024)
        C = mix(C, rgb(139, 66, 34), .8*ss(.010, .005, abs(g+.003)))
        C = mix(C, rgb(255, 227, 146), ss(.0075, .004, abs(g)))
        C = mix(C, rgb(255, 255, 226), ss(.004, .001, abs(g-.002)))
    # 金の腕輪の小さな留め飾り
    clasp = abs(y-.008)/.020 + abs(z-1.218-.22*(y-.008))/.020
    outer = ss(.03, .057, x-cx)
    C = mix(C, rgb(137, 76, 34), ss(1.34, 1.18, clasp)*outer)
    C = mix(C, rgb(255, 217, 125), ss(1.14, .92, clasp)*outer)
    C = mix(C, rgb(255, 252, 225), ss(.92, .46, clasp)*outer)
    # 親指のつけ根と、柄を巻いた指の間
    hand = ss(.629, .529, z)*ss(-.141, -.176, y)
    C = mix(C, rgb(35, 31, 39), hand*ss(.019, .005, abs(x-.238-.68*(z-.55))))
    C = mix(C, rgb(35, 31, 39), hand*ss(.015, .003, abs(x-.276+.91*(z-.527)))*ss(.32, .27, x))
    for t in (-1, 0, 1):
        u = abs(x-.251-.053*t+.20*(-.096-y))
        C = mix(C, rgb(30, 27, 35), ss(.009, .002, u)*ss(.526, .461, z)*ss(-.016, -.096, y))
    return C


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'head':
        return face_paint(P, C)
    if part == 'body':
        return body_paint(P, N, C, noise)
    if part == 'wrap':
        return wrap_paint(P, N, C, noise)
    if part == 'arm':
        return arm_paint(P, N, C, noise)
    if part == 'collar':
        C = fur(C, np.ones(len(C)), P, N, noise)
        return mix(C, rgb(255, 212, 124), .35+.17*np.sin(73*x+83*z))
    if part in ('cap', 'bang', 'mane', 'curl'):
        # 髪の裏は灰桜色、背中は飴色。先で反った束は輪郭側を明るく。
        g = noise(P*[36, 35, 6])
        C = mix(C, rgb(255, 217, 140), .12*ss(.33, .0, y))
        C *= 1-ss(.106, .300, y)[:, None]*[.008, .145, .321]
        C = mix(C, rgb(216, 193, 181), ss(1.49, 1.35, z)*ss(.25, .116, y)*ss(.42, -.16, N[:, 1]))
        C = mix(C, rgb(210, 129, 61), .072*ss(.49, .71, g)+.18*ss(.2, -.7, N[:, 2]))
        C = mix(C, rgb(255, 241, 189), .12*ss(.40, .26, g))
        if part == 'cap':
            az = np.arctan2(x, .023-y)
            line = np.cos(az*37+z*9)
            C = mix(C, rgb(184, 102, 44), .33*ss(.15, 1., line)*ss(1.749, 1.888, z))
        C = mix(C, rgb(234, 169, 77), .27*ss(.024, .003, abs(z-1.501+.40*(x-.24)))*
                ss(.15, .30, x)*ss(.16, .036, y))
        C = mix(C, rgb(255, 253, 224), .77*ss(.038, .005, abs(z-1.792-.022*np.sin(x*116+y*8)))*
                ss(.40, -.27, N[:, 1]))
        return C
    if part == 'horn':
        a = np.arctan2(x-.12-.19*(z-1.860), -(y+.17))
        g = z+.035*H.zig(a*1.42)
        C = mix(C, rgb(100, 117, 149), ss(1.755, 1.840, g))
        C = mix(C, rgb(245, 94, 51), ss(1.804, 1.884, g))
        C = mix(C, rgb(255, 215, 68), ss(1.858, 1.949, g))
        C = mix(C, rgb(255, 248, 151), ss(1.931, 2.061, z)*.7)
        return mix(C, rgb(255, 252, 194), .80*ss(.19, .024, abs(a+.21))*ss(1.820, 1.925, z))
    if part == 'club':
        q = P-HUB
        v, u = q@LEAF, q@SPAN
        a = np.arctan2(u, v)
        r = np.hypot(u, v)
        # 柄の柾目、板の放射状の溝、葉先に残る明るい色。
        along = q@SHAFT
        cross = q@np.cross(SHAFT, FACE)
        grain = np.sin(cross*408+1.3*np.sin(along*34+cross*67)+along*8)
        C = mix(C, rgb(148, 90, 49), .45*ss(.2, .94, grain))
        C = mix(C, rgb(236, 177, 109), .28*ss(-.15, -.91, grain))
        C = mix(C, rgb(117, 74, 51), .68*ss(.014, .003, abs(cross-.036))*ss(.0, .126, along))
        C = mix(C, rgb(102, 63, 42), .69*ss(.04, .105, u)*ss(.018, -.050, v))
        blade = ss(.077, .161, v-.44*u)*ss(.82, .44, a)*ss(-1.86, -1.64, a)
        C = mix(C, rgb(218, 154, 94), blade)
        C = mix(C, rgb(255, 238, 220), ss(.198, .469, r+.145*ss(.0, -1., a))*blade)
        vein = H.zig((a+1.518)*4.775)
        C = mix(C, rgb(125, 75, 46), (.11*ss(.25, .93, np.sin(a*81+r*12))+
                .74*ss(.47, .14, r)*ss(.29, .03, vein))*blade)
        return C
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        h = np.zeros(len(q))
        if part in ('cap', 'bang', 'mane', 'curl'):
            h = noise(q*[49, 47, 7])*.0028
        if part in ('collar', 'club', 'wrap'):
            h = noise(q*[51, 50, 14])*.0024
        if part == 'body':
            z = q[:, 2]
            h = noise(q*[60, 58, 11])*.0026*ss(.96, 1.04, z)*ss(1.43, 1.38, z)
        rough = {'horn': .36, 'body': .72, 'arm': .72, 'mane': .57}.get(part, .74)
        return h, np.ones(len(q)), np.full(len(q), .50), np.full(len(q), rough)
    return f
