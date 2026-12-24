"""ちょこ。紅のドレス、金鈴と白い風切羽。座標は +Z が上、-Y が正面。"""
import numpy as np
from scipy.spatial import cKDTree

import human as H
from pixie import MOTION, Profile
from sculpt import Part, rot, smoothstep as ss, spline

NAME = 'choco_ssr'
CRISP = True
EXTRA = {'bound': 1.82, 'glow': .52, 'dim': .50}
SHADE = (.65, .43, .49)
PALETTE = {
    'skin': (249, 186, 171), 'silk': (247, 204, 186),
    'rose': (201, 126, 122), 'ruby': (167, 24, 45), 'red': (179, 36, 50),
    'garnet': (96, 12, 32), 'wine': (62, 9, 24), 'blaze': (249, 104, 93),
    'hair': (142, 26, 42), 'fire': (196, 40, 54), 'root': (66, 12, 26),
    'copper': (162, 47, 31), 'amber': (235, 94, 50), 'umber': (82, 24, 18),
    'white': (249, 230, 215), 'shell': (224, 188, 182), 'mauve': (148, 111, 112),
    'shade': (115, 78, 79), 'gold': (202, 129, 57), 'bronze': (101, 43, 19),
    'gleam': (255, 212, 124), 'horn': (90, 44, 36), 'black': (43, 11, 21),
}
col, mix = H.mixer(PALETTE)
TEXEL = {'head': 4.4, 'fringe': 1.65, 'cap': 1.35, 'hair': 1.05, 'side': .94,
         'dress': 1.65, 'skirt': 1.24, 'clasp': 2.3, 'charm': 2.2,
         'legs': 1.16, 'wrist': 1.15, 'hand': 1.55, 'horn': 1.4,
         'wing': .80, 'cover': .77, 'pad': .8, 'ribbon': .88, 'plume': .85,
         'ruff': 1.10, 'cuff': 1.12, 'bell': 1.42, 'star': 1.52, 'tail': .82}

HIP, KNEE, ANKLE = (.086, .014, 1.023), (.060, -.032, .649), (.050, .024, .134)
SHOULDER, ELBOW, WRIST = (.144, .010, 1.533), (.220, .015, 1.302), (.373, -.051, 1.112)
ROOT, JOINT, BEND = (.057, .078, 1.405), (.23, .213, 1.473), (.399, .287, 1.698)
TAIL = [(0, .095, 1.092), (-.021, .209, .797), (-.149, .294, .499),
        (-.374, .361, .251), (-.310, .391, .146)]
BONES = {
    'hips': (None, (0, .015, 1.016), (0, .015, 1.108)),
    'spine': ('hips', (0, .015, 1.108), (0, .010, 1.313)),
    'chest': ('spine', (0, .010, 1.313), (0, .010, 1.535)),
    'neck': ('chest', (0, .010, 1.535), (0, 0, 1.631)),
    'head': ('neck', (0, 0, 1.636), (0, -.008, 1.915)),
    'thighL': ('hips', HIP, KNEE), 'shinL': ('thighL', KNEE, ANKLE),
    'footL': ('shinL', ANKLE, (.057, -.113, .038)),
    'clavL': ('chest', (.027, .009, 1.527), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW), 'foreL': ('armL', ELBOW, WRIST),
    'handL': ('foreL', WRIST, (.487, -.090, 1.068)),
    'hair1': ('head', (0, .115, 1.717), (0, .200, 1.254)),
    'hair2': ('hair1', (0, .200, 1.254), (0, .312, .655)),
    'tail1': ('hips', TAIL[0], TAIL[1]), 'tail2': ('tail1', TAIL[1], TAIL[2]),
    'tail3': ('tail2', TAIL[2], TAIL[3]), 'tail4': ('tail3', TAIL[3], TAIL[4]),
    'wingAL': ('chest', ROOT, JOINT), 'wingBL': ('wingAL', JOINT, BEND),
    'wing1L': ('wingBL', BEND, (.898, .432, 1.704)),
    'wing2L': ('wingBL', BEND, (.603, .395, .854)),
    'skirtL': ('hips', (.103, .018, 1.108), (.311, .160, .472)),
}
BONE_R = {**H.BONE_R, 'hips': .123, 'thigh': .091, 'shin': .082, 'head': .157,
          'skirt': .164, 'hand': .055, 'hair1': .17, 'hair2': .17,
          'wingA': .130, 'wingB': .135, 'wing1': .14, 'wing2': .14}
WING = ['wingA', 'wingB', 'wing1', 'wing2']
LOCKS = ['hair1', 'hair2']
HEM = ['hips', 'skirt']


def rgb(*a):
    return np.array(a) / 255.


def line(x, w, aa=.0015):
    return ss(w+aa, w-aa, abs(x))


def unit(a):
    return a / np.maximum(1e-9, np.linalg.norm(a, axis=-1, keepdims=True))


class Sweep(Part):
    """曲線に沿って断面を送り、両端を閉じる。束ごとの長さ・幅・表裏を彩色にも使う。"""

    def __init__(self, name, tris, bones, only=False):
        super().__init__(name, voxel=.00025, tris=tris, only=only)
        self.bones = bones.split() if isinstance(bones, str) else bones
        self.rows = []

    def strand(self, path, guide=(0, 1, 0), *, mid=False, vertical=False, shape=None,
               steps=8, sides=32, tag=0):
        # path = (x, y, z, 半幅, 半厚) の列。正中の束と胴は上から下へ。
        # 細長い束は先端に小さ過ぎる三角形が密集しないよう断面数を抑える。
        if self.name in ('hair', 'side'):
            sides, steps = (15, 14) if tag == 3 else (38, 31)
        elif self.name == 'fringe':
            sides, steps = 44, 10
        p = spline(path, steps)
        if self.name in ('hair', 'side', 'fringe'):
            # 先細る部分だけ節の間隔を広げる。一本の先に微小面が集中すると、
            # 軽量化後にそちらの面だけが残り、胴の長いカーブが失われる。
            cut = min(.00031*sides, p[:, 4].max()*.46)
            p = np.vstack((p[0], p[p[:, 4] > cut], p[-1]))
        xyz = p[:, :3]
        if vertical:
            side, normal = np.array([[1., 0, 0]]), np.array([[0, 1., 0]])
        else:
            axis = unit(np.gradient(xyz, axis=0))
            side = unit(np.cross(axis, guide))
            normal = np.cross(side, axis)
        a = np.linspace(-np.pi/2, np.pi/2 if mid else 1.5*np.pi, sides, endpoint=mid)
        u, v = np.cos(a)[None, :], np.sin(a)[None, :]
        t = np.linspace(0, 1, len(p))[:, None]
        rings = (xyz[:, None] + (side*p[:, 3:4])[:, None]*u[..., None]
                 + (normal*p[:, 4:5])[:, None]*v[..., None])
        if shape:
            rings = shape(rings, t, u, v)
        uv = np.stack(np.broadcast_arrays(t, u, v, float(tag)), axis=-1)
        points = np.vstack([xyz[0], rings[1:-1].reshape(-1, 3), xyz[-1]])
        attrs = np.vstack([[0, 0, 0, tag], uv[1:-1].reshape(-1, 4), [1, 0, 0, tag]])
        if mid:
            points[:, 0] = np.maximum(0., points[:, 0])
        ix = np.arange(1, len(points)-1).reshape(-1, sides)
        if not mid:
            ix = np.c_[ix, ix[:, 0]]
        i, j = ix[:-1, :-1].ravel(), ix[1:, :-1].ravel()
        k, l = ix[1:, 1:].ravel(), ix[:-1, 1:].ravel()
        cap = np.zeros(ix.shape[1]-1, int)
        faces = np.vstack([np.c_[i, j, k], np.c_[i, k, l], np.c_[cap, ix[0, :-1], ix[0, 1:]],
                           np.c_[ix[-1, :-1], cap + len(points)-1, ix[-1, 1:]]])
        self.rows.append((points, faces, attrs))
        return self

    def separate(self, counts):
        """重なった毛束を個別に焼く。別の束から色や法線が移るのを防ぐ。"""
        if len(self.rows) != len(counts):
            raise ValueError(f'{self.name}: 各束の面数を指定してください')
        for row, count in zip(self.rows, counts):
            strand = Sweep(self.name, count, self.bones)
            strand.rows.append(row)
            yield strand

    def mesh(self, half=False):
        offset = 0
        tris = []
        for p, f, _ in self.rows:
            tris.append(f+offset)
            offset += len(p)
        points = np.vstack([r[0] for r in self.rows])
        self.coords = np.vstack([r[2] for r in self.rows])
        self.tree = cKDTree(points)
        return points, np.vstack(tris)

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))

        def tint(key, amount=1.):
            a = np.clip(amount, 0, 1)
            w[:] *= 1 - np.asarray(a)[..., None]
            w[:, names.index(key)] += a

        if len(P) == len(self.coords) and np.array_equal(P, self.tree.data):
            coords = self.coords
        else:
            d, i = self.tree.query(P, k=5)
            a = 1/(d+.00001)
            coords = np.einsum('ijk,ij->ik', self.coords[i], a/a.sum(1, keepdims=True))
        surface(self.name, tint, *coords.T)
        return w


def head():
    h = Part('head', voxel=.00257, tris=390, bone='head')
    h.add(Profile([
        (1.628, 0, -.076, .004, .004), (1.636, 0, -.068, .022, .030),
        (1.653, 0, -.061, .047, .052), (1.684, 0, -.052, .078, .076),
        (1.731, 0, -.045, .099, .097), (1.776, 0, -.033, .110, .110),
        (1.824, 0, -.020, .109, .110), (1.911, 0, -.005, .074, .073)
    ]))
    h.ball((0, -.139, 1.714), (.008, .010, .012), k=.013)
    yield h

    cap = Part('cap', voxel=.00324, tris=418, bone='head')
    cap.add(Profile([
        (1.598, 0, .108, .009, .008), (1.623, 0, .089, .058, .054),
        (1.689, 0, .052, .112, .102), (1.775, 0, .012, .142, .150),
        (1.855, 0, .006, .138, .151), (1.917, 0, 0, .116, .129),
        (1.963, 0, .002, .079, .092), (1.987, 0, .001, .038, .045),
        (1.991, 0, 0, .003, .004)
    ]), mat='hair')
    cap.ball((0, -.162, 1.702), (.128, .163, .181), k=.006, cut=True)
    for p, m, q, r in [((.112, .002, 1.819), (.158, .010, 1.797), (.222, .025, 1.815), .033),
                       ((.109, .015, 1.767), (.151, .026, 1.740), (.192, .036, 1.743), .023)]:
        cap.chain([(*p, r), (*m, r*.74), (*q, .002)], k=.005, mat='hair', n=5, mirror=True)
    yield cap

    # 額の大きな逆三角と、こめかみから頬へ曲がる束。
    bang = Sweep('fringe', 372, 'head')
    bang.strand([(0, -.064, 1.954, 0, 0), (0, -.129, 1.909, .039, .021),
                 (0, -.153, 1.849, .045, .021), (0, -.162, 1.791, .032, .014),
                 (0, -.155, 1.753, 0, 0)], mid=True, vertical=True)
    bang.strand([(.009, -.049, 1.969, 0, 0), (.042, -.125, 1.905, .035, .018),
                 (.063, -.141, 1.832, .032, .019), (.074, -.135, 1.796, .017, .011),
                 (.081, -.128, 1.766, 0, 0)], (-.47, 1, 0), tag=1)
    bang.strand([(.013, -.049, 1.962, 0, 0), (.074, -.115, 1.900, .034, .017),
                 (.108, -.099, 1.811, .032, .025), (.111, -.109, 1.736, .024, .017),
                 (.076, -.105, 1.675, 0, 0)], (-.84, 1, 0), tag=2)
    yield from bang.separate((94, 112, 166))
    horn = Sweep('horn', 142, 'head')
    horn.strand([(.075, .002, 1.877, 0, 0), (.106, .004, 1.905, .037, .032),
                 (.152, .006, 1.929, .026, .024), (.181, -.003, 1.957, .015, .015),
                 (.194, -.014, 1.996, 0, 0)])
    yield horn
    curl = Sweep('curl', 54, 'head', True)
    curl.strand([(0, .012, 1.953, 0, 0), (.007, .012, 1.995, .005, .005),
                 (-.012, .005, 2.022, .004, .004), (-.049, .009, 2.011, .003, .003),
                 (-.070, .013, 1.967, 0, 0)], steps=3, sides=6)
    yield curl


def hair():
    # 耳の後ろから一旦まとめた髪を二分。大きな弧を三層作り、細い房を手前に返す。
    r = Sweep('hair', 706, LOCKS)
    r.strand([(.041, .080, 1.822, 0, 0), (.067, .134, 1.600, .072, .041),
              (.082, .200, 1.313, .073, .043), (.131, .258, 1.073, .074, .047),
              (.153, .337, .915, .059, .040), (.124, .372, .759, .036, .024),
              (.035, .357, .672, 0, 0)])
    r.strand([(.092, .034, 1.794, 0, 0), (.122, .100, 1.524, .043, .044),
              (.162, .150, 1.236, .055, .047), (.226, .259, .984, .048, .035),
              (.206, .304, .813, .040, .027), (.100, .302, .660, 0, 0)], (-.3, 1, 0), tag=1)
    r.strand([(.025, .142, 1.658, 0, 0), (.055, .243, 1.390, .034, .019),
              (.083, .324, 1.133, .045, .025), (.111, .397, .926, .032, .017),
              (.079, .414, .859, .017, .011), (.042, .417, .795, 0, 0)], tag=2)
    yield from r.separate((290, 252, 164))

    s = Sweep('side', 700, LOCKS)
    # 袖の裏を通って左右に広がる長い髪。内側にカール、外側の二本には鈴を吊るす。
    s.strand([(.090, .032, 1.800, 0, 0), (.173, .069, 1.534, .065, .046),
              (.294, .072, 1.303, .076, .043), (.481, .085, 1.094, .066, .045),
              (.671, .122, .931, .055, .039), (.751, .147, .770, .039, .026),
              (.676, .144, .564, 0, 0)], tag=1)
    s.strand([(.089, .060, 1.757, 0, 0), (.164, .120, 1.463, .051, .040),
              (.278, .147, 1.185, .080, .043), (.466, .174, .990, .060, .037),
              (.604, .192, .844, .042, .024), (.646, .199, .684, .018, .014),
              (.623, .181, .625, 0, 0)], tag=2)
    s.strand([(.114, .008, 1.753, 0, 0), (.235, .025, 1.462, .023, .016),
              (.454, .029, 1.187, .033, .022), (.709, .041, 1.018, .037, .027),
              (.889, .078, .815, .030, .021), (.895, .095, .687, .014, .012),
              (.892, .096, .665, 0, 0)])
    s.strand([(.440, .069, 1.140, 0, 0), (.665, .086, .973, .041, .030),
              (.800, .110, .793, .026, .019), (.823, .114, .615, 0, 0)], tag=3)
    yield from s.separate((218, 184, 200, 98))


def skirt_fold(a, t):
    # 腰に寄せたひだを裾へ向かって扇状に開く。
    return np.cos(14*a + .70*np.sin(4*a)*ss(.53, .12, t))


HEM_Z = .692          # スカートの裾。ひざの少し上


def hem_wave(a):
    """ひだの山を長めに垂らした裾。縁取りと形で共用する。"""
    return .017*(1-np.cos(14*a)) - .010*np.sin(a)**2


def outfit():
    # 前後一周を同じ赤い布でつなぎ、肩から帯まで緩やかに絞る。
    d = Sweep('dress', 308, 'hips spine chest neck clav')
    d.strand([(0, 0, 1.702, 0, 0), (0, .001, 1.644, .038, .042),
              (0, .008, 1.590, .048, .048), (0, .010, 1.548, .154, .077),
              (0, .006, 1.486, .157, .097), (0, .005, 1.402, .147, .104),
              (0, .006, 1.337, .137, .101), (0, .008, 1.229, .125, .093),
              (0, .013, 1.134, .140, .100), (0, .013, 1.043, .152, .104),
              (0, .016, .988, .136, .090), (0, .017, .95, 0, 0)], mid=True, vertical=True)
    yield d

    # 襟の下の菱形の台座を身頃の上に重ねる。
    clasp = Sweep('clasp', 60, d.bones)
    clasp.strand([(0, -.091, 1.529, 0, 0), (0, -.099, 1.488, .028, .017),
                  (0, -.101, 1.478, .036, .021), (0, -.103, 1.468, .028, .017),
                  (0, -.097, 1.427, 0, 0)], mid=True, vertical=True, sides=16, steps=4)
    yield clasp

    # 一周する襟と帯。白い毛先を表面の山に合わせる。
    fur = Sweep('ruff', 340, 'hips spine chest clav')
    for height, width, depth, h, n in [(1.529, .204, .119, .028, 8), (1.114, .165, .144, .025, 7)]:
        def arc(g, t, u, v):
            a = np.arctan2(u, -v)
            wave = np.cos(a*n*2 + .5)
            turn = .049 if height < 1.2 else .026
            edge = .011*wave + .006*np.cos(a*26) + .005*np.cos(a*36 + t*3)
            g[..., 2] += turn*u*ss(.08, .36, t) - edge*ss(.15, .59, t)
            g[..., 1] += v*(.005*wave+.003*np.cos(a*31))
            return g
        fur.strand([(0, .01, height+h*1.73, 0, 0),
                    (0, .01, height+h, width*.81, depth*.90),
                    (0, .01, height, width, depth), (0, .01, height-h, width*.97, depth*.96),
                    (0, .01, height-h*1.48, 0, 0)], mid=True, vertical=True, sides=58, shape=arc)
    yield fur

    # 腰から長靴の縁まで前後の切れ目がないスカート。内側に裾を折り返す。
    def flutes(g, t, u, v):
        a = np.arctan2(u, -v)
        opening = ss(1.122, HEM_Z+.046, g[..., 2])
        # 上端と裏地は滑らかに閉じ、ひだを裾の折り返しに集中させる。
        fade = ss(0, .15, t)*ss(.99, .74, t)
        wave = skirt_fold(a, t)*(.003 + .013*opening)*fade
        g[..., 2] += hem_wave(a)*opening*fade
        g[..., 0] += u*wave
        g[..., 1] += v*wave
        return g

    # 膝を曲げたときに、膝下の布はすねの動きにもなじませる。
    skirt = Sweep('skirt', 448, 'hips thigh shin')
    skirt.strand([(0, .014, 1.151, 0, 0), (0, .013, 1.120, .149, .109),
                  (0, .010, 1.043, .176, .139), (0, .007, .900, .194, .160),
                  (0, .000, .790, .212, .186), (0, .000, .722, .228, .203),
                  (0, .000, HEM_Z+.002, .232, .207), (0, .000, HEM_Z+.005, .215, .191),
                  (0, .000, .736, .192, .172), (0, .008, .800, .122, .108),
                  (0, .016, .826, 0, 0)], mid=True, vertical=True, sides=99, shape=flutes)
    yield skirt

    pearl = Sweep('clasp', 44, skirt.bones)
    pearl.strand([(0, -.126, 1.068, 0, 0), (0, -.138, 1.049, .013, .012),
                  (0, -.146, 1.030, .020, .018), (0, -.145, 1.017, .015, .013),
                  (0, -.141, 1.009, 0, 0)], mid=True, vertical=True, sides=14, steps=4)
    yield pearl

    # 帯の鎖から下がる金の雫。上端はスカートに縫い込み、下端を少し浮かせる。
    for x, y in [(.054, -.123), (.105, -.099)]:
        z = 1.055 + .25*x
        charm = Sweep('charm', 40, skirt.bones)
        charm.strand([(x, y+.016, z+.010, 0, 0), (x, y, z, .007, .007),
                      (x, y-.006, z-.017, .006, .006), (x, y-.011, z-.029, .012, .011),
                      (x, y-.013, z-.039, .011, .010), (x, y-.014, z-.056, 0, 0)],
                     vertical=True, steps=3, sides=10)
        yield charm

    # スカートに隠れる上部を細く収め、膝を大きく出しても布を突き抜けないようにする。
    for only in (True, 'R'):
        p = Part('legs', voxel=.0041, tris=274, only=only)
        p.bones = ['hips', 'thigh', 'shin', 'foot']
        p.add(Profile([
            (.076, .053, .012, .022, .027), (.119, .051, .023, .039, .047),
            (.208, .049, .024, .036, .041), (.291, .050, .015, .041, .046),
            (.446, .055, -.001, .061, .069), (.530, .058, -.019, .056, .061),
            (.580, .060, -.025, .053, .058), (.624, .064, -.020, .055, .060),
            (.683, .071, -.012, .057, .062), (.757, .075, .000, .050, .054),
            (.820, .080, .015, .022, .027)
        ]))
        p.ball((.054, .020, .093), (.041, .052, .058), k=.014)
        p.ball((.054, -.048, .061), (.042, .097, .040), rot(20, 0, 0), k=.023)
        p.ball((.054, -.113, .030), (.042, .054, .028), k=.013)
        p.cone((.054, .048, .070), (.054, .059, .011), .022, .011, k=.008)
        yield p
        trim = Sweep('cuff', 136, 'shin foot', only)
        for x, y, z, w in [(.059, -.023, .564, .064), (.050, .020, .165, .049)]:
            def tufts(g, t, u, v):
                a = np.arctan2(u, -v)
                g[..., 2] += .014*u - (.023+.026*np.cos(6*a)) * ss(.38, .72, t)
                return g
            trim.strand([(x, y, z+.031, 0, 0), (x, y, z+.022, w*.85, w*.96),
                         (x, y, z, w, w*1.07), (x, y, z-.026, w*1.06, w*1.13),
                         (x, y, z-.030, 0, 0)], vertical=True, shape=tufts, sides=64)
        yield trim


def arms():
    a = Sweep('wrist', 478, 'clav arm fore')
    a.strand([(.098, .011, 1.556, 0, 0), (*SHOULDER, .052, .057),
              (.173, .007, 1.465, .044, .045), (.195, .013, 1.420, .047, .049),
              (*ELBOW, .043, .048), (.275, -.006, 1.205, .057, .060),
              (.315, -.028, 1.153, .067, .069), (*WRIST, .054, .055),
              (.383, -.057, 1.103, 0, 0)])
    # 広袖の下側は肘から折れ、赤い裏地を見せながら垂れる。
    a.strand([(.231, .008, 1.279, 0, 0), (.282, -.002, 1.190, .062, .052),
              (.314, .003, 1.093, .076, .065), (.359, .041, .981, .053, .043),
              (.471, .050, .846, 0, 0)], tag=1)
    a.strand([(.314, -.065, 1.172, 0, 0), (.358, -.075, 1.112, .058, .057),
              (.372, -.058, 1.027, .057, .054), (.446, -.018, .919, 0, 0)], tag=2)
    yield from a.separate((246, 116, 116))

    hand = Part('hand', voxel=.0024, tris=308)
    hand.bones = ['fore', 'hand']
    hand.cone((.354, -.042, 1.122), (.425, -.075, 1.097), .027, .032, k=.013, mirror=True)
    hand.ball((.439, -.080, 1.085), (.065, .026, .040), rot(18, 19, -9), k=.009, mirror=True)
    for i in range(4):
        c = (.462, -.092 + .011*i, 1.095-.015*i)
        end = (.555 + (.0, .008, -.002, -.021)[i], -.103+.011*i, 1.051-.013*i)
        hand.cone(c, end, .011, .006, k=.003, mirror=True)
    hand.chain([(.421, -.080, 1.106, .017), (.455, -.103, 1.127, .012),
                (.496, -.118, 1.131, .006)], k=.004, n=3, mirror=True)
    yield hand


def leaf(name, path, widths, bones, sag=.014, res=(3, 4), facing=(0, 1, 0)):
    """羽軸のカーブに沿う左右の縁。断面の中央を持ち上げる。"""
    p = np.array(path)
    cross = unit(np.cross(np.gradient(p, axis=0), facing)) * np.array(widths)[:, None]
    return dict(name=name, a=list(p-cross), b=list(p+cross), top=None, scallop=0,
                sag=sag, res=res, out='white', inn='shell', facing=facing, bones=bones)


def wings():
    # 風切羽。上から下まで先の角度、長さ、奥行きを個別に変える。
    tips = [
        (.937, .480, 1.842, .078), (.984, .495, 1.645, .082),
        (.856, .482, 1.466, .085), (.793, .476, 1.303, .080),
        (.744, .473, 1.122, .072), (.673, .469, .950, .079),
        (.697, .465, .812, .077), (.706, .458, .606, .076),
        (.572, .411, .803, .067), (.486, .381, .923, .064),
        (.419, .348, 1.020, .056), (.341, .300, 1.104, .052),
        (.311, .260, 1.161, .046), (.228, .216, 1.194, .044),
        (.150, .168, 1.205, .046)
    ]
    for i, (x, y, z, w) in enumerate(tips):
        q = np.interp(i, [0, 5, 8, 14], [1, .89, .74, .06])
        p = np.array([np.interp(q, [0, .45, 1], a) for a in zip(ROOT, JOINT, BEND)])
        p[2] -= .034
        end = np.array([x, y, z])
        arc = np.array([.008 if i < 5 else -.018, -.044, -.037 if i < 3 else .027])
        path = [p, .72*p+.28*end+arc*.6, .34*p+.66*end+arc, end]
        yield leaf('wing', path, [w*.33, w, w*.88, .002], WING, sag=.014)
    # 肩から外へ向かう雨覆。背面に一段重ね、根元は厚い翼骨に埋める。
    for i, (x, y, z, w) in enumerate([
            (.621, .427, 1.811, .057), (.703, .447, 1.706, .067),
            (.657, .459, 1.579, .064), (.627, .470, 1.431, .063),
            (.583, .459, 1.318, .061), (.533, .436, 1.194, .058),
            (.458, .397, 1.149, .054), (.382, .351, 1.127, .047),
            (.317, .327, 1.190, .053), (.230, .278, 1.249, .048),
            (.156, .202, 1.265, .044)]):
        p = np.array(BEND if i < 6 else JOINT) + [0, .021, -.012]
        end = np.array([x, y, z])
        yield leaf('cover', [p, (p+end)*.5+[.009, .017, .005], end], [.017, w, .002],
                   WING, sag=.013, res=(3, 3))

    # 翼の丸い付け根を覆う小雨覆。列を曲げ、外側ほど大きく開く。
    for i in range(7):
        t = i/6
        p = np.array([np.interp(t, [0, .48, 1], a) for a in zip(ROOT, JOINT, BEND)])
        p += [.015, .038, .020]
        d = np.array([.064+.075*t, .102, -.154+.124*t**4])
        yield leaf('cover', [p, p+.52*d+[.003, .022, .001], p+d],
                   [.014, .044+.013*t, .002], WING, sag=.008, res=(3, 3))


def train():
    # 腰飾り。長い白羽、短い重ね羽、裏地の濃い燕尾、星留めの細い帯。
    for path, w in [
        ([(.128, .027, 1.093), (.276, .047, .850), (.420, .093, .470),
          (.469, .152, .260), (.427, .177, .115)], .078),
        ([(.139, .005, 1.092), (.307, .008, .832), (.448, .055, .657),
          (.549, .123, .475), (.554, .154, .348)], .068),
        ([(.137, .026, 1.093), (.272, .038, .865), (.364, .075, .674),
          (.477, .081, .496), (.512, .103, .324)], .071),
    ]:
        yield leaf('plume', path, [.023, w*.77, w, w*.66, .002], HEM, res=(3, 5),
                   facing=(.34, -.94, 0))
    for path, widths in [
        ([(.110, .056, 1.123), (.189, .145, .905), (.245, .182, .644),
          (.283, .213, .323)], [.041, .095, .075, .017]),
        ([(.153, -.028, 1.134), (.292, -.023, .929), (.456, .018, .733),
          (.582, .068, .478)], [.024, .072, .054, .003]),
        ([(.153, .008, 1.102), (.356, .031, .928), (.560, .068, .725),
          (.657, .076, .501), (.711, .090, .256)], [.024, .030, .013, .033, .062])
    ]:
        yield leaf('ribbon', path, widths, HEM, sag=.018, res=(3, 4), facing=(.34, -.94, 0))

    # 背中側に沿わせた遊び毛と、一方だけが渡る交差した毛先。
    yield leaf('wisp', [(.143, .137, 1.425), (.230, .172, 1.174), (.272, .258, .927),
                        (.250, .339, .812), (.154, .389, .709)],
               [.004, .009, .013, .012, .001], LOCKS, sag=.004, res=(2, 9))
    yield dict(leaf('wisp', [(.147, .350, 1.022), (.099, .415, .942), (.045, .433, .876),
                             (-.046, .446, .831), (-.130, .395, .813)],
                    [.007, .014, .013, .009, .001], LOCKS, sag=.003, res=(2, 9)), only=True)

    # 漂う細い後れ毛
    for path in [
        [(.117, .013, 1.771), (.327, .007, 1.398), (.579, .004, 1.179),
         (.783, .017, .932), (.771, .037, .773)],
        [(.355, .039, 1.240), (.632, .031, 1.104), (.860, .048, .968),
         (.942, .091, .841), (.888, .098, .681)],
        [(.498, .093, 1.057), (.736, .091, .841), (.788, .113, .678),
         (.747, .118, .554), (.704, .139, .538)]
    ]:
        yield leaf('wisp', path, [.002, .004, .005, .004, .001], LOCKS, sag=.002, res=(2, 8))


def sheets():
    return [*wings(), *train()]


def jewel(p, x, y, z, r, kind=0, stretch=1):
    p.strand([(x, y, z+r*h*stretch, r*w, r*w) for h, w in
              [(1.25, 0), (.82, .51), (.17, 1), (-.52, .86), (-.89, .43), (-1.24, 0)]],
             steps=4, sides=16, vertical=True, tag=kind)


def ornaments():
    pad = Sweep('pad', 186, WING)
    pad.strand([(.028, .028, 1.443, 0, 0), (.107, .143, 1.388, .088, .047),
                (.237, .211, 1.434, .099, .052), (.365, .281, 1.615, .073, .057),
                (.422, .295, 1.687, .051, .045), (.480, .334, 1.727, 0, 0)], (-.46, 1, 0), steps=33, sides=48)
    yield pad
    # 翼を留める星。軸を包む小さな胴と、表裏の二つの浮き彫りをひとつにつなぐ。
    star = Sweep('star', 356, WING)
    x, y, z = BEND

    def points(g, t, u, v):
        a = np.arctan2(v, u)
        r = abs((a+.38) % (np.pi/3)-np.pi/6)
        radius = 1/(np.cos(r) + 3.2*np.sin(r))
        scale = 1 + (radius-1)*ss(.025, .045, abs(g[..., 1]-y))
        g[..., 0] = x+(g[..., 0]-x)*scale
        g[..., 2] = z+(g[..., 2]-z)*scale
        g[..., 1] += .28*(g[..., 0]-x)
        return g

    lip = [(.083, 0), (.075, .029), (.069, .046), (.055, .091), (.042, .081), (.033, .043)]
    bends = lip + [(0, .032)] + [(-d, r) for d, r in lip[::-1]]
    star.strand([(x, y+dy, z, r, r) for dy, r in bends], (0, 0, 1),
                steps=3, sides=48, shape=points)
    # 鎖を翼の表裏それぞれに沿わせ、羽の内側に埋まらない位置に落とす。
    for dy, fall in ((-.083, -.060), (.084, .056)):
        star.strand([(x, y+dy*.63, z+.011, 0, 0), (x, y+dy*.83, z-.027, .008, .008),
                     (x-.011, y+dy+fall*.23, z-.077, .006, .006),
                     (x-.015, y+dy+fall*.39, z-.126, .011, .010),
                     (x-.018, y+dy+fall*.57, z-.158, .005, .005),
                     (x-.022, y+dy+fall*.75, z-.213, .013, .012),
                     (x-.028, y+dy+fall*.95, z-.275, .006, .006),
                     (x-.031, y+dy+fall, z-.307, 0, 0)], steps=2, sides=7)
        jewel(star, x-.030, y+dy+fall, z-.299, .023)
    yield from star.separate((184, 56, 30, 56, 30))

    clip = Sweep('bell', 174, 'head')
    clip.strand([(0, .144, 1.654, 0, 0), (0, .174, 1.604, .032, .027),
                 (0, .193, 1.576, .024, .022), (0, .202, 1.532, 0, 0)], mid=True, vertical=True)
    clip.strand([(.115, -.031, 1.785, 0, 0), (.136, -.048, 1.723, .009, .008),
                 (.151, -.058, 1.681, .005, .005), (.171, -.066, 1.640, .010, .010),
                 (.202, -.079, 1.570, .005, .005),
                 (.211, -.080, 1.543, 0, 0)])
    jewel(clip, .204, -.081, 1.563, .016, 1, 1.55)
    yield from clip.separate((72, 68, 34))
    hair = Sweep('bell', 218, LOCKS)
    for x, y, z in [(.892, .096, .670), (.822, .114, .608)]:
        jewel(hair, x, y, z, .034)
        hair.strand([(x, y, z, 0, 0), (x, y, z-.039, .012, .012),
                     (x-.012, y+.012, z-.096, .018, .018),
                     (x-.027, y+.019, z-.160, 0, 0)], tag=2)
        jewel(hair, x-.023, y+.018, z-.142, .016, 1)
    yield hair
    hem = Sweep('bell', 212, HEM)
    for xyz in [(.282, .213, .301), (.671, .087, .235), (.201, -.054, .999), (.551, .061, .730)]:
        jewel(hem, *xyz, .032, stretch=1.25)
    yield hem
    tail = Sweep('tail', 152, 'tail1 tail2 tail3 tail4', True)
    tail.strand([(*TAIL[0], 0, 0), (-.015, .172, .94, .012, .012),
                 (*TAIL[1], .011, .011), (*TAIL[2], .010, .010),
                 (-.301, .330, .368, .009, .009), (*TAIL[3], .009, .009),
                 (-.359, .378, .178, .008, .008), (*TAIL[4], .008, .008),
                 (-.294, .395, .141, 0, 0)], steps=2, sides=5)
    tail.strand([(-.336, .381, .157, 0, 0), (-.316, .391, .149, .038, .013),
                 (-.247, .400, .131, 0, 0)], steps=2, sides=4)
    yield tail


def parts():
    return [*head(), *hair(), *outfit(), *arms(), *ornaments()]


def displace(part, P, N):
    return np.zeros(len(P))


def surface(name, tint, t, u, v, tag):
    """束の局所座標。幅方向の色を軸に沿わせ、折り返した先でも同じ毛筋を保つ。"""
    if name in ('fringe', 'hair', 'side'):
        front = name == 'fringe'
        back = ss(-.63, .70, v) * (not front)
        w = u + .097*np.sin(t*5+tag*1.32) + .05*np.sin(3*u+5*t)
        line1 = abs(np.sin(w*5.2 + tag*2+.6*t))
        line2 = abs(np.sin(w*9 - 2*t + tag*.3))
        gloss = t + .029*np.sin(6*w) + .014*np.sin(16*w)
        tint('fire' if front else 'hair')
        tint('copper', back)
        tint('umber', .64*back*(name == 'side'))
        tint('root', (1-back)*(.46*ss(.48, .90, t)+.36*ss(.33, -.04, t)))
        tint('umber', back*(.69*ss(.55, .98, t)+.21*ss(.32, .08, t)))
        tint('blaze', (.16+.12*back)*ss(.30, .9, line1)*ss(.9, .31, t))
        tint('fire', .36*ss(.78, .50, abs(w-.18))*ss(.91, .51, t))
        tint('amber', .54*back*ss(.63, .32, abs(w+.36))*ss(.84, .42, t))
        tint('root', .44*ss(.37, .025, line1) + .69*ss(.70, 1, abs(u)))
        tint('black', .14*ss(.48, .0, line2)+.65*ss(.86, .995, abs(u)))
        if not front:
            tint('umber', .72*ss(.61, .93, t)*back)
            tint('black', .44*ss(.73, .98, t))
        band = ss(.096, .007, abs(gloss-(.40 if front else .47)))
        tint('blaze', band*(.26+.26*line2)+.15*ss(.1, .02, abs(w+.39)))
        tint('silk', .63*band*ss(.4, 1, line1)*ss(.23, .05, abs(w-.26)))
    elif name == 'horn':
        tint('horn')
        tint('black', .6*ss(.75, .21, u)+.22*ss(.7, .2, t))
        tint('gold', .87*ss(.62, 1, t)+.33*ss(.29, .92, u))
        tint('bronze', .54*ss(.22, 0, abs(np.sin(t*27+u*.54))))
        tint('gleam', .62*ss(.20, .01, abs(u-.49))*ss(.55, .95, t))
    elif name in ('star', 'bell'):
        tint('gold')
        tint('bronze', .55*ss(.35, -.6, u)+.45*ss(.52, .8, t))
        tint('gleam', .87*ss(.32, .06, abs(u-.33))*ss(.7, .23, t))
        tint('white', ss(.55, .87, tag)*ss(1.43, 1.14, tag))
        if name == 'bell':
            tint('ruby', ss(1.5, 1.86, tag))
    elif name == 'wrist':
        tint('shell')
        tint('white', .79*ss(.18, .77, abs(v)))
        tint('mauve', .5*ss(.2, .9, abs(u))+.3*ss(.0, -.65, u))
        tint('ruby', ss(1.2, 1.8, tag))
        tint('garnet', .73*ss(1.2, 1.8, tag)*ss(.0, -.8, u))
    elif name in ('pad', 'ruff', 'cuff'):
        tint('white')
        tint('shell', .86*ss(.33, .88, t))
        tint('mauve', .44*ss(.79, .94, t))
        if name == 'ruff':
            # 斜めに重なる毛束の先を白く、付け根の谷を桜鼠にする。
            a = np.arctan2(u, -v)
            tufts = np.sin(a*25 + 4.3*t + .6*np.sin(13*a))
            tint('mauve', .57*ss(.26, .58, t)*ss(-.23, -.98, tufts))
            tint('white', .89*ss(-.42, .85, tufts))
        if name == 'pad':
            for j in range(4):
                a = t*6.9 + .32*np.sin(3*t) + j*.54 - .18*u
                m = 2*abs(a % 1-.5)
                edge = u - (.77 - j*.47 - .27*m**1.8)
                tint('mauve', .57*ss(.21, .0, abs(edge-.056)))
                tint('white', .87*ss(.05, -.10, edge))
                tint('shell', .83*ss(.0, -.13, edge)*ss(.53, .98, m))
    elif name == 'skirt':
        a = np.arctan2(u, -v)
        fold = skirt_fold(a, t)
        tint('red')
        tint('garnet', (.47+.33*ss(.17, .49, t))*ss(.63, -.97, fold))
        tint('fire', .85*ss(.07, .96, fold)*ss(.19, .54, t))
        tint('blaze', .16*ss(.34, .94, fold)*line(t-.52-.024*fold, .13, .12))
        tint('wine', .88*ss(.60, .76, t))
    else:
        tint('ruby')


def expression(P, N):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    f = ss(-.060, -.095, y)
    c = mix(col['skin'], rgb(214, 121, 125), .53*ss(.49, .98, abs(N[:, 0]))+.27*ss(-.15, -.80, N[:, 2]))
    cheek = np.hypot(x-.066, (z-1.716)*1.45)
    c = mix(c, rgb(247, 126, 125), .49*ss(.043, .009, cheek))
    c = mix(c, rgb(161, 70, 76), .33*ss(1.768, 1.827, z))
    c = H.look(P, c, mix, (230, 78, 68), (99, 16, 37), lash=(50, 12, 20),
               white=(255, 237, 224), x0=.051, z0=1.749, w=.0309, top=.0132, bot=.0117,
               lean=.025, iw=.0172, ih=.0179, dx=-.0027, pupil=.43, th=.0045, wing=.0175,
               wslope=.25, low=.43, dbl=True, hl=((-.31, .33, .20, .22), (.35, -.47, .12, .14)),
               brow=(1.786, .06, .0020, .030, (146, 38, 51)), mouth=None, nose=None)
    c = mix(c, rgb(189, 95, 86), .69*f*ss(.007, .002, np.hypot(x, z-1.707)))
    c = mix(c, col['white'], .84*f*ss(.004, .001, np.hypot(x, z-1.715)))
    c = mix(c, rgb(228, 107, 109), .57*ss(1, .48, np.hypot(x/.021, (z-1.669)/.008))*f)
    c = mix(c, rgb(147, 33, 41), line(z-1.670-10*x*x, .0020)*ss(.021, .015, x)*f)
    return mix(c, col['white'], .84*line(z-1.664, .0015)*ss(.011, .006, x)*f)


def hairline(P, c):
    # 分け目を前髪と頭頂の両方に通し、毛束の境目を同じ濃淡でつなぐ。
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    seam = z-1.933+3.15*x*x
    roots = mix(col['fire'], col['root'], .52*line(seam, .005, .008))
    roots = mix(roots, col['root'], .71*line(x, .004, .005)*ss(-.009, .008, seam))
    roots = mix(roots, col['blaze'], .32*line(x-.038+.77*(z-1.936), .010, .011))
    return mix(c, roots, .87*line(seam, .021, .022)*ss(-.038, -.093, y))


def crown(P, N):
    x, y, z = P.T
    a = np.arctan2(x, -.01-y)
    back = ss(-.05, .104, y)
    # 後頭部の毛筋は絞られた襟足を起点に、左右に開いて頭の丸みに沿う。
    radius = np.interp(z, [1.60, 1.63, 1.70, 1.81, 1.92, 1.99],
                       [.035, .064, .119, .146, .116, .012])
    s = x/radius
    phase = a*(1-back) + (2.95 - 1.38*s + .081*np.cos(12*z))*back
    phase += .07*np.sin(4*phase+z*11)
    streak = np.sin(phase*10.5+1.1)
    thin = np.sin(phase*42+2*z)
    c = mix(col['fire'], col['copper'], back)
    c = mix(c, col['root'], .41*ss(1.849, 1.60, z)+.28*ss(-.72, -.99, streak))
    c = mix(c, col['black'], .14*ss(-.71, -.98, thin))
    c = mix(c, col['amber'], back*.53*ss(.06, .91, streak))
    c = mix(c, col['blaze'], .14*ss(.35, .98, thin))
    h = z-1.918+.039*np.cos(a*2)+.006*thin
    c = mix(c, col['silk'], .49*line(h, .014, .017)*ss(-.28, .72, streak))
    c = mix(c, col['root'], back*(.59*line(s-.017, .022, .035)+.58*line(s-.66-.10*np.sin(z*10), .021, .024)))
    c = mix(c, col['blaze'], .31*line(s-.48+.045*np.sin(z*24), .072, .078)*ss(1.65, 1.92, z))
    c = mix(c, col['root'], .76*line(x, .003, .004)*ss(1.934, 1.962, z)*ss(-.004, -.051, y))
    return hairline(P, mix(c, col['root'], .64*ss(.26, .96, -N[:, 2])))


def dress(P, N):
    """一枚の赤い身頃に金糸の縁。背中側にも同じ布を回す。"""
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    front = ss(.015, -.040, y)
    seam = x - (.056 + .032*ss(1.230, 1.505, z) + .014*ss(1.23, 1.13, z))
    c = mix(col['red'], col['garnet'], .58*ss(.073, .150, x)+.23*ss(1.38, 1.12, z))
    c = mix(c, col['fire'], .73*ss(.007, -.022, seam)*front)
    c = mix(c, col['garnet'], .62*line(seam, .008, .007))
    c = mix(c, col['gold'], .85*line(seam, .003, .0025))
    c = mix(c, col['blaze'], .24*line(seam+.014, .005, .006))
    c = mix(c, col['garnet'], .48*ss(1.465, 1.514, z))
    # 身頃は肋骨の下まで。裾に金糸を通し、その下はおなか
    hem = 1.292 + .012*np.cos(2*np.arctan2(x, -y)) - .020*ss(.03, .0, x)*front
    c = mix(c, col['garnet'], .6*ss(.030, .004, z-hem))
    c = mix(c, col['gold'], .94*line(z-hem-.010, .006, .003))
    belly = mix(rgb(250, 205, 190), rgb(214, 132, 122), .60*ss(.45, .98, abs(N[:, 0])) + .30*ss(.040, .0, hem-z))
    belly = mix(belly, rgb(190, 104, 98), .7*ss(1.1, .7, np.hypot(x/.005, (z-1.186)/.009))*front)
    return mix(c, belly, ss(.002, -.002, z-hem))


def skirt_cloth(P, C):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    a = np.arctan2(x*.898, -y)
    h = z - HEM_Z - hem_wave(a)
    # 赤いひだと暗い裏地の間に、裾の波に沿って細い金糸を通す。
    c = mix(C, col['garnet'], .64*ss(.063, .028, h))
    c = mix(c, col['gold'], .94*line(h-.037, .006, .003))
    c = mix(c, col['gleam'], .60*line(h-.042, .003, .002))
    c = mix(c, col['ruby'], .72*ss(.02, .00, h))
    # 白い毛皮の帯に沿って金の鎖を巡らす。
    belt = z-1.055-.25*x
    c = mix(c, col['garnet'], .74*ss(-.029, .007, belt))
    c = mix(c, col['gold'], line(belt, .007, .003))
    return mix(c, col['gleam'], .55*line(belt-.003, .003)*(.5+.5*np.cos(224*x)))


def paint(part, P, N, C, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        return expression(P, N)
    if part == 'cap':
        return crown(P, N)
    if part in ('hair', 'side', 'fringe', 'horn', 'curl'):
        if part == 'fringe':
            return hairline(P, C)
        return C
    if part == 'dress':
        return dress(P, N)
    if part == 'charm':
        c = mix(col['bronze'], col['gold'], ss(-.57, .13, N[:, 2]))
        c = mix(c, col['gleam'], ss(.16, .68, N[:, 2]))
        c = mix(c, col['ruby'], .75*line(z-1.039-.25*x, .004, .003))
        return mix(c, col['white'], .91*ss(.55, .09, np.hypot(N[:, 0]+.34, N[:, 2]-.36)))
    if part == 'clasp':
        # 菱形の金枠に白い石、腰の真珠には小さな金の留め。
        diamond = x/.036 + abs(z-1.478)/.051
        edge = mix(col['gold'], col['gleam'], ss(-.50, .52, N[:, 2]))
        c = mix(col['garnet'], col['ruby'], ss(-.65, .69, N[:, 2]))
        bail = ss(1.037, 1.046, z)*ss(1.11, 1.08, z)
        c = mix(c, edge, line(diamond-.81, .112, .083)+bail)
        pearl = mix(col['shell'], col['white'], ss(-.68, .37, N[:, 2]))
        c = mix(c, pearl, ss(.50, .34, diamond)+ss(1.046, 1.039, z))
        return mix(c, rgb(255, 252, 235), .82*ss(.30, .06, np.hypot(N[:, 0]-.28, N[:, 2]-.41)))
    if part in ('star', 'bell'):
        c = mix(C, col['bronze'], .79*ss(-.12, -.8, N[:, 2]))
        c = mix(c, col['gleam'], .75*ss(.15, .72, N[:, 2]))
        if part == 'star':
            dx, dz = x-BEND[0], z-BEND[2]
            d = np.hypot(dx, dz)
            a = np.arctan2(dz, dx)
            c = mix(c, col['bronze'], .84*line(d-.026, .005)+.60*ss(-.1, -.7, np.sin(a*6)))
            c = mix(c, col['gleam'], .9*line(d-.019, .004))
            c = mix(c, col['white'], .91*ss(.014, .004, d))
            links = np.sin(224*dz)
            c = mix(c, col['gleam'], .84*ss(.18, .77, links)*ss(-.042, -.067, dz))
            c = mix(c, col['bronze'], .58*ss(.08, -.86, links)*ss(-.061, -.104, dz))
        else:
            c = mix(c, col['bronze'], .57*line(N[:, 2]+.12, .09, .05))
            c = mix(c, col['gleam'], .83*line(N[:, 2]-.05, .08, .05))
        return mix(c, col['white'], .94*ss(.28, .065, np.hypot(N[:, 0]+.37, N[:, 2]-.58)))
    if part in ('cuff', 'ruff', 'pad'):
        fur = noise(P*[69, 77, 20]+4)
        c = mix(C, col['mauve'], .58*ss(.15, -.8, N[:, 2])+.22*ss(.39, .19, fur))
        if part == 'cuff':
            q = x-np.where(z>.34, .059, .050)
            h = z-np.where(z>.34, .551, .152)
            c = mix(c, col['bronze'], ss(.027, .017, abs(q)+abs(h)))
            c = mix(c, col['gold'], ss(.021, .013, abs(q)+abs(h)))
            c = mix(c, col['gleam'], ss(.012, .004, abs(q-.005)+abs(h-.003)))
        return mix(c, col['white'], .51*ss(.54, .83, fur))
    if part == 'wrist':
        c = mix(C, col['ruby'], ss(1.402, 1.417, z)+ss(1.206, 1.129, z)*ss(.302, .36, x))
        fold = z+.38*x-1.414+.015*N[:, 1]
        c = mix(c, col['mauve'], .40*line(fold, .010, .008)+.24*line(fold+.031, .009, .008))
        c = mix(c, col['gold'], .91*line(z-.45*x-1.323, .006))
        c = mix(c, col['shell'], .82*line(z-.45*x-1.311, .006))
        return mix(c, col['white'], ss(1.529, 1.554, z))
    if part == 'hand':
        return mix(col['silk'], col['rose'], .58*ss(.13, -.72, N[:, 2]))
    if part == 'skirt':
        return skirt_cloth(P, C)
    if part == 'legs':
        a = np.arctan2(x-.055, .01-y)
        c = mix(col['red'], col['garnet'], .78*ss(.25, .95, abs(N[:, 0]))+.3*ss(.50, .41, z))
        c = mix(c, col['blaze'], .45*line(a-.46, .17, .10))
        c = mix(c, col['gold'], ss(.010, .002, abs(z-.026))+.93*ss(.050, .060, y)*ss(.110, .070, z))
        for h in (.514, .115):
            q = x-(.058 if h > .2 else .052)
            c = mix(c, col['gold'], ss(.023, .016, abs(q)+abs(z-h)*.68))
            c = mix(c, col['white'], ss(.018, .011, abs(q)+abs(z-h+.045)*.54))
            c = mix(c, col['shell'], .84*ss(.012, .006, abs(q)+abs(z-h+.086)*.68))
        c = mix(c, col['garnet'], .56*line(abs(a)-1.18, .065, .08))
        # 長靴の口から上は素足
        knee = mix(rgb(250, 205, 190), rgb(214, 132, 122), .55*ss(.35, .95, abs(N[:, 0]))+.35*ss(.64, .70, z))
        return mix(c, knee, ss(.588, .594, z))
    return mix(C, col['garnet'], .68*ss(.1, -.83, N[:, 2]))


def detail(part, HP, HN, Scales, noise):
    def f(q):
        zero = np.zeros(len(q))
        r = {'charm': .34, 'clasp': .35, 'bell': .31, 'star': .34, 'horn': .46, 'fringe': .58, 'hair': .51, 'cap': .52}.get(part, .69)
        if part in ('dress', 'skirt'):
            silk = noise(q*[74, 74, 29])
            return .00072*silk, zero+1, .40+.20*silk, zero+.60
        if part in ('cuff', 'ruff', 'pad'):
            g = noise(q*[55, 62, 20])
            return .003*g, .84+.16*g, .22+.5*g, zero+r
        return zero, zero+1, zero+.50, zero+r
    return f


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    s = 2*u-1
    m = abs(s)
    if name in ('ribbon', 'wisp'):
        c = mix(col['ruby'], col['garnet'], .83*ss(-.36, .62, s)+.33*ss(.84, .14, v))
        c = mix(c, col['blaze'], .46*ss(.48, .03, abs(s+.36-.20*np.sin(v*6))))
        c = mix(c, col['wine'], .69*ss(.78, .95, m))
        if name == 'ribbon':
            h = np.sin(4*s+3*v)
            c = mix(c, col['garnet'], .56*ss(.33, .98, h))
            c = mix(c, col['gold'], .74*line(m-.873, .046, .053))
    else:
        # 羽弁の両側に、軸から斜めに開く細い羽枝。重なる縁には暖色の陰を置く。
        back = side == 'out' if name != 'plume' else side == 'in'
        seed = noise(P*16)
        grain = np.sin(v*100 - m*12 + seed*4)
        shade = .36*ss(-.2, .97, s)+.67*ss(.64, .02, v)
        if name == 'cover':
            shade *= .92
        if name == 'plume':
            shade *= .81
        c = mix(col['white'], col['mauve'], shade + .092*grain + (.079 if back else .22))
        c = mix(c, col['shade'], .71*ss(.76, .99, m)+.3*ss(.16, .03, v))
        c = mix(c, col['mauve'], .55*ss(.11, .03, m))
        c = mix(c, col['white'], .57*line(s+.098, .031, .042)*ss(1, .50, v))
    return c, lambda q: noise(q*63)*.0011, np.full(len(P), .69)

