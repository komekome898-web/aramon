"""ピクシー。丸いボブと巻き角、ハートの胸当て、二枚の膜を持つ小悪魔。"""
import numpy as np
import human as H
from sculpt import Blade, Part, rot, smoothstep as ss, spline

NAME = 'pixie'
MOTION = 'imp'
CRISP = True
EXTRA = {'bound': 1.55, 'glow': 1.32, 'dim': .44}
SHADE = (.88, .67, .73)
PALETTE = {
    'skin': (255, 233, 215), 'fluff': (255, 230, 211), 'white': (255, 247, 238),
    'red': (181, 44, 66), 'dark': (108, 38, 59), 'light': (209, 58, 79),
    'hair': (174, 34, 63), 'lining': (123, 83, 116),
    'horn': (227, 144, 131), 'tip': (85, 140, 185),
    'claw': (235, 174, 146), 'out': (144, 52, 60), 'in': (98, 63, 95),
}
TEXEL = {'head': 3.0, 'body': 1.38, 'arm': 1.33, 'fringe': 1.20,
         'web': .78, 'tail': .82}

# 骨と外形で共有する関節と翼の稜線
SHOULDER, ELBOW, WRIST = (.091, .012, 1.422), (.153, .030, 1.220), (.236, .040, 1.034)
HIP, KNEE, ANKLE = (.090, .018, .988), (.105, -.018, .584), (.124, .024, .122)
ROOT, HINGE, TIP = (.042, .070, 1.331), (.275, .195, 1.246), (.302, .235, 1.446)
OUTER = [TIP, (.361, .277, 1.281), (.408, .344, 1.083), (.420, .415, .874)]
RIB = [TIP, (.296, .266, 1.253), (.279, .323, 1.012)]
UPPER = [TIP, (.288, .213, 1.368), HINGE]
INNER = [HINGE, (.175, .171, 1.258), (.087, .121, 1.282),
         (.041, .070, 1.255), (.043, .061, 1.182)]
TAIL = [(0, .090, 1.070), (.064, .313, .840), (.267, .473, .557),
        (.476, .606, .545), (.570, .700, .441)]

BONES = {
    'hips': (None, (0, .018, .985), (0, .018, 1.060)),
    'spine': ('hips', (0, .018, 1.062), (0, .012, 1.235)),
    'chest': ('spine', (0, .012, 1.235), (0, .012, 1.433)),
    'neck': ('chest', (0, .012, 1.450), (0, .004, 1.518)),
    'head': ('neck', (0, .004, 1.525), (0, 0, 1.868)),
    'thighL': ('hips', HIP, KNEE), 'shinL': ('thighL', KNEE, ANKLE),
    'footL': ('shinL', ANKLE, (.115, -.106, .040)),
    'clavL': ('chest', (.027, .012, 1.433), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW), 'foreL': ('armL', ELBOW, WRIST),
    'handL': ('foreL', WRIST, (.267, .040, .921)),
    'hair1': ('head', (0, .148, 1.674), (0, .186, 1.490)),
    'tail1': ('hips', TAIL[0], TAIL[1]), 'tail2': ('tail1', TAIL[1], TAIL[2]),
    'tail3': ('tail2', TAIL[2], TAIL[3]), 'tail4': ('tail3', TAIL[3], TAIL[4]),
    'wingAL': ('chest', ROOT, HINGE), 'wingBL': ('wingAL', HINGE, TIP),
    'wing1L': ('wingBL', TIP, OUTER[-1]), 'wing2L': ('wingBL', TIP, RIB[-1]),
}
BONE_R = {**H.BONE_R, 'chest': .11, 'hips': .115, 'thigh': .091, 'arm': .060,
          'hand': .056, 'head': .23, 'hair1': .125, 'wing2': .087}
WING = ['chest', 'wingA', 'wingB', 'wing1', 'wing2']


class Profile:
    """高さごとに中心をずらせる楕円断面。頬からあご、膝から足首の丸みをつなぐ。"""

    def __init__(self, rows):
        self.rows = spline(rows, 6)
        self.rows[:, 3:] = np.maximum(.001, self.rows[:, 3:])

    def bounds(self):
        z, x, y, w, h = self.rows.T
        return (np.array([(x-w).min(), (y-h).min(), z.min()]),
                np.array([(x+w).max(), (y+h).max(), z.max()]))

    def dist(self, x, y, z):
        heights = self.rows[:, 0]
        cx, cy, w, h = (np.interp(z, heights, q) for q in self.rows.T[1:])
        r = (np.hypot((x-cx)/w, (y-cy)/h) - 1) * np.minimum(w, h)
        return np.maximum(r, np.maximum(heights[0]-z, z-heights[-1]))


def body():
    # 上着と短いズボンは脚まで連続した一枚の面。身頃にはゆとりを持たせる。
    b = Part('body', voxel=.0052, tris=2100)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'thigh', 'shin', 'foot']
    b.add(Profile([
        (.930, 0, .015, .026, .034), (.969, 0, .016, .110, .079),
        (1.028, 0, .016, .164, .098), (1.077, 0, .014, .155, .093),
        (1.140, 0, .013, .140, .087), (1.212, 0, .011, .121, .081),
        (1.284, 0, .010, .107, .077), (1.370, 0, .010, .097, .077),
        (1.418, 0, .010, .095, .075), (1.457, 0, .012, .075, .052),
        (1.476, 0, .012, .038, .039)
    ]), mat='fluff')
    b.cone((.024, .012, 1.431), SHOULDER, .042, .039, k=.023, mirror=True)
    b.chain([(0, .012, 1.444, .040), (0, .012, 1.487, .039),
             (0, .006, 1.511, .031), (0, 0, 1.560, .032)], n=3, k=.010)
    b.add(Profile([
        (.034, .119, .018, .037, .032), (.102, .123, .022, .061, .061),
        (.176, .126, .018, .065, .066), (.346, .124, .013, .070, .078),
        (.461, .117, -.004, .063, .067), (.578, .103, -.018, .058, .062),
        (.662, .103, -.014, .062, .072), (.762, .102, -.002, .070, .081),
        (.797, .102, .002, .079, .089), (.856, .100, .009, .081, .091),
        (.928, .097, .015, .083, .095), (1.007, .089, .018, .082, .096),
        (1.068, .078, .016, .069, .081), (1.114, .070, .016, .041, .044)
    ]), k=.026, mat='fluff', mirror=True)
    b.ball((.121, .005, .073), (.064, .081, .071), k=.023, mirror=True)
    b.ball((.115, -.058, .059), (.069, .103, .056), rot(7, 0, -7), k=.019, mirror=True)
    for i, x in enumerate((.073, .109, .145)):
        b.ball((x, -.134 + i*.005, .042), (.025, .038, .037), k=.013, mirror=True)
    return b


def arms():
    a = Part('arm', voxel=.0038, tris=1200)
    a.bones = ['clav', 'arm', 'fore', 'hand']
    a.chain([(*SHOULDER, .040), (.118, .020, 1.346, .039), (*ELBOW, .041),
             (.193, .036, 1.130, .048), (*WRIST, .048)], k=.009, n=4, mirror=True)
    # てのひらを正面にすこし向け、親指と丸い三本指を分ける
    a.ball((.252, .036, .985), (.059, .039, .063), rot(0, -17, 12), k=.016, mirror=True)
    for i, (x, end) in enumerate(((.219, .899), (.253, .891), (.285, .906))):
        y = .020 + i*.008
        a.chain([(x, y, .967, .022), (x+.011, y-.004, .935, .019),
                 (x+.014, y-.011, end+.015, .014)], n=3, k=.005, mirror=True)
    a.chain([(.214, .014, .998, .024), (.201, .002, .961, .016),
             (.199, -.002, .932, .011)], n=3, k=.010, mirror=True)
    return a


def face():
    h = Part('head', voxel=.0033, tris=720, bone='head')
    h.add(Profile([
        (1.525, 0, -.079, .002, .002), (1.529, 0, -.079, .038, .047),
        (1.536, 0, -.077, .068, .068),
        (1.554, 0, -.071, .106, .090), (1.583, 0, -.064, .128, .113),
        (1.647, 0, -.055, .155, .137), (1.719, 0, -.049, .172, .144),
        (1.784, 0, -.036, .146, .136), (1.849, 0, -.020, .080, .079)
    ]))
    h.ball((0, -.185, 1.606), (.006, .006, .009), k=.011)
    return h


def lock(p, path, normal, mat='hair', mirror=True, k=.0016):
    """刃形の断面を、先端で内へ巻き込む。各点は中心、幅、厚み。"""
    path = spline(path, 6)
    for a, b in zip(path, path[1:]):
        p.add(Blade(a[:3], b[:3], a[3], b[3], a[4], b[4], normal),
              k=k, mat=mat, mirror=mirror)


def bob():
    p = Part('hair', voxel=.0048, tris=1890, soft=.002)
    p.bones = ['head', 'hair1']
    p.add(Profile([
        (1.524, 0, .075, .070, .058), (1.550, 0, .061, .137, .116),
        (1.603, 0, .036, .180, .169), (1.708, 0, .016, .210, .209),
        (1.788, 0, .013, .204, .198), (1.865, 0, .009, .165, .154),
        (1.922, 0, .004, .095, .097), (1.945, 0, .002, .039, .042),
        (1.949, 0, .001, .006, .007)
    ]), mat='hair')
    p.ball((0, -.219, 1.577), (.193, .221, .234), k=.012, cut=True)
    # 顔のわきの一番長い束と、外側から頬の方へ曲がる束
    lock(p, [(.090, -.084, 1.866, .046, .020), (.144, -.131, 1.766, .061, .029),
             (.168, -.116, 1.656, .050, .028), (.149, -.111, 1.571, .030, .016),
             (.130, -.099, 1.511, .003, .003)], (.78, -.68, 0))
    lock(p, [(.133, -.016, 1.856, .052, .021), (.191, -.045, 1.757, .078, .023),
             (.192, -.032, 1.655, .073, .023), (.174, -.046, 1.583, .049, .019),
             (.166, -.052, 1.518, .003, .003)], (1, -.24, 0))
    # 後ろは短くまとまる丸い外形。内側だけ藤色にして、振り向いた時も見えるようにする
    for angle, z in ((104, 1.511), (128, 1.498), (152, 1.510), (176, 1.518)):
        u = np.radians(angle)
        nx, ny = np.sin(u), -np.cos(u)
        lock(p, [(nx*r, y+ny*r, h, w, d) for r, y, h, w, d in [
            (.150, .009, 1.854, .041, .018), (.202, .014, 1.752, .067, .019),
            (.193, .021, 1.627, .056, .024), (.175, .026, 1.565, .038, .017),
            (.137, .030, z, .004, .004)]], (nx, ny, 0))
    for angle, z in ((68, 1.499), (98, 1.506), (130, 1.481), (152, 1.477)):
        u = np.radians(angle)
        nx, ny = np.sin(u), -np.cos(u)
        lock(p, [(nx*.179, ny*.179, 1.660, .048, .018),
                 (nx*.169, ny*.169, 1.568, .049, .020),
                 (nx*.145, ny*.138, z, .003, .003)], (nx, ny, 0), mat='lining')
    lock(p, [(.112, -.028, 1.671, .037, .021), (.124, -.061, 1.571, .033, .017),
             (.087, -.043, 1.493, .002, .003)], (.45, -1, 0), mat='lining')
    return p


def fringe():
    # 左右の分け目をずらすため、前髪だけ鏡写しを使わない
    p = Part('fringe', voxel=.0036, tris=625, bone='head', only=True)
    for x0, xm, xt, z, width, lead in [
            (-.083, -.106, -.094, 1.711, .036, -.006),
            (-.055, -.074, -.038, 1.701, .040, .002),
            (.056, .055, .039, 1.697, .045, -.002),
            (-.012, -.009, .018, 1.694, .053, .013)]:
        lock(p, [(x0*.6, -.075, 1.920, width*.62, .012),
                 (x0, -.143 + x0*x0*2, 1.874, width, .017),
                 (xm, -.202 + xm*xm*2.2 - lead, 1.770, width, .020),
                 ((xt+xm)*.5, -.210 + xm*xm*2.2 - lead, z+.035, width*.52, .014),
                 (xt, -.209 + xt*xt*2.1 - lead, z, .003, .003)],
             (xm*4, -1, .10), mirror=False, k=.0016)
    return p


def horns():
    p = Part('horn', voxel=.0034, tris=380, bone='head')
    # 根元を太く取り、前へ回りながら両脇へ下がる角
    lock(p, [(.119, -.008, 1.864, .033, .036), (.160, -.011, 1.865, .039, .048),
             (.194, -.032, 1.840, .032, .043), (.216, -.065, 1.805, .018, .026),
             (.234, -.104, 1.773, .002, .002)], (0, -1, .08), mat='horn')
    return p


def wings():
    w = Part('wingbone', voxel=.0042, tris=820, soft=.002)
    w.bones = WING
    # 扁平な腕と翼指。膜と共通の曲線を使い、根元は肩甲骨へ向かって幅広くする
    def spar(path, radii, mat='red'):
        lock(w, [(*q, r, r*.65) for q, r in zip(path, radii)], (.24, -1, 0), mat=mat, k=.003)
    spar([ROOT, (.091, .129, 1.303), (.170, .171, 1.262), HINGE], [.042, .035, .026, .026])
    spar(UPPER, [.026, .017, .023])
    spar(OUTER, [.025, .017, .011, .003])
    spar(RIB, [.016, .013, .005])
    spar([TIP, (.288, .220, 1.504), (.262, .205, 1.548)], [.026, .017, .002], 'claw')
    return w


class Arrow:
    """くさびの左右を切り込み、中心の稜から薄い刃先へつなぐ。"""
    def __init__(self):
        self.c = np.array(TAIL[-1])
        self.d = np.array((.68, .39, -.62))
        self.d /= np.linalg.norm(self.d)
        self.s = np.array((.62, 0, .68))
        self.s /= np.linalg.norm(self.s)
        self.n = np.cross(self.d, self.s)

    def bounds(self):
        return self.c-.17, self.c+.17

    def dist(self, x, y, z):
        def dot(v):
            return (x-self.c[0])*v[0] + (y-self.c[1])*v[1] + (z-self.c[2])*v[2]
        u, v, h = np.abs(dot(self.s)), dot(self.d), np.abs(dot(self.n))
        rim = u + .48*v - .070
        return np.maximum(np.maximum(rim, -v-.49*u-.004), h+.30*rim-.003)


def tail():
    t = Part('tail', voxel=.0042, tris=480, only=True)
    t.bones = ['tail1', 'tail2', 'tail3', 'tail4']
    t.chain([(*TAIL[0], .018), (*TAIL[1], .016), (.177, .410, .622, .016),
             (*TAIL[2], .017), (.384, .545, .551, .016),
             (*TAIL[3], .015), (*TAIL[4], .014)], n=4, k=.003, mat='red')
    # 矢じりには稜をつけ、先端から両側へ返しを出す
    t.add(Arrow(), k=.005, mat='red')
    return t


def parts():
    return [body(), arms(), face(), bob(), fringe(), horns(), wings(), tail()]


def sheets():
    s = dict(name='web', res=(6, 6), out='out', inn='in', facing=(0, 1, 0), bones=WING)
    return [dict(a=OUTER, b=RIB, top=None, scallop=.241, sag=.019, **s),
            dict(a=RIB, b=INNER, top=UPPER, scallop=.184, sag=.014, **s)]


def displace(part, P, N):
    return np.zeros(len(P))


def detail(part, HP, HN, Scales, noise):
    def f(q):
        z = np.zeros(len(q))
        return z, z+1, z+.5, z+(.56 if part == 'horn' else .78)
    return f


def rgb(r, g, b):
    return np.array((r, g, b)) / 255


col, mix = H.mixer(PALETTE)


def line(d, half, aa=.0012):
    return ss(half+aa, half-aa, np.abs(d))


def expression(P, N):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    f = ss(-.070, -.110, y)
    c = mix(col['skin'], rgb(247, 169, 173), .46*ss(.052, .014, np.hypot(x-.111, (z-1.610)*1.55)))
    c = mix(c, rgb(241, 133, 139), .35*ss(.0, -.84, N[:, 2])+.16*ss(.67, .95, abs(N[:, 0])))
    # 紅の瞳。目尻に向かって上がる上まぶたから、三角の短いまつ毛を下ろす
    u = (x-.046)/.080
    lid = 1.672 + .006*(1-(1-u)**2)
    lash = rgb(89, 25, 44)
    under = ss(.001, -.001, z-lid)
    t = (z-1.653)/.030
    s = (x-.071-.002*t)/.0205
    eye = (np.abs(s)**2.7 + np.abs(t)**2.7)**(1/2.7)
    iris = mix(rgb(119, 31, 51), rgb(181, 39, 64), ss(.67, -.69, t))
    iris = mix(iris, rgb(130, 22, 42), .61*ss(.82, .98, eye))
    iris = mix(iris, rgb(213, 74, 95), .19*ss(.84, .0, np.hypot(s+.12, (t+.57)*1.8)))
    c = mix(c, col['white'], under*f*ss(1.02, .94, np.hypot((x-.081)/.039, (z-1.650)/.031)))
    c = mix(c, iris, f*ss(1.06, .94, eye)*under)
    width = .0020 + .004*ss(0, .62, u)
    c = mix(c, lash, line(z-lid, width)*ss(-.04, .08, u)*ss(1.07, .90, u)*f)
    q = (z-1.647)/.036
    c = mix(c, lash, line(x-.108-.018*q, np.clip(q, 0, 1)*.010)*ss(0, .16, q)*ss(1.09, .87, q)*f)
    c = mix(c, rgb(119, 37, 51), .80*line(z-lid-.010, .0015)*ss(-.05, .08, u)*ss(.93, .58, u)*f)
    c = mix(c, rgb(131, 48, 59), .84*line(z-1.724-.09*(x-.088), .0016)*ss(.035, .025, abs(x-.090))*f)
    c = mix(c, rgb(207, 79, 85), .78*ss(.007, .002, np.hypot(x*1.26, z-1.611))*f)
    return mix(c, rgb(98, 30, 49), line(z-1.582-19*x*x, .0025)*ss(.015, .010, x)*f)


def hair_colour(part, P, N):
    x, y, z = P.T
    a = np.arctan2(abs(x), .012-y)
    c = mix(col['hair'], col['light'], .12*ss(1.71, 1.92, z))
    c = mix(c, rgb(125, 32, 59), .63*ss(1.790, 1.520, z) + .22*ss(.0, -.7, N[:, 2]))
    if part == 'fringe':
        # 前髪のつやは大小三つの尖った形
        for dx, dz, skew, w, h in ((-.041, 1.844, .35, .014, .027),
                                    (-.012, 1.834, -.10, .009, .017),
                                    (.025, 1.834, -.55, .011, .021)):
            t = (z-dz)/h
            d = np.abs(x-dx-skew*(z-dz))/w + np.abs(t+.21)**1.5*.70
            c = mix(c, rgb(238, 113, 120), ss(1.10, .85, d)*ss(-1., -.71, t)*(y < -.10))
        # 分け目に沿う片側だけの照り返し
        curl = -.092 + .063*((z-1.882)/.049)**2
        glint = ss(1.850, 1.869, z)*ss(1.945, 1.919, z)
        c = mix(c, rgb(222, 70, 86), ss(.003, -.002, x-curl)*glint)
        c = mix(c, rgb(255, 144, 149), line(x-curl+.012, .003)*glint)
        c = mix(c, rgb(120, 21, 45), .77*ss(.42, .76, abs(N[:, 0]))*ss(1.817, 1.712, z))
        return mix(c, rgb(140, 21, 53), .67*ss(-.32, -.70, N[:, 2]))
    # 襟足の丸い光の帯と、外側の赤からすみれ色へ移る毛先
    stripe = a*2.60 + .078*np.sin(11*a) + .48*z
    shine = H.zig(stripe)
    g = z-1.846+.004*np.cos(4*a)
    edge = -.009-.011*shine-.004*np.sin(13*a)
    c = mix(c, rgb(218, 103, 111), .83*ss(edge-.007, edge+.003, g)*ss(.013, .000, g)
            * ss(.0, .17, shine)*ss(1.67, 2.15, a))
    sweep = a + 4*(z-1.74)**2
    depth = ss(1.752, 1.590, z)
    c = mix(c, rgb(119, 25, 55), .70*ss(1.01, 1.05, sweep)*ss(1.38, 1.35, sweep)*depth)
    c = mix(c, rgb(130, 29, 58), .54*line(sweep-1.52, .11, .01)*depth)
    c = mix(c, rgb(221, 62, 75), .83*line(a-.79-.92*(1.83-z), .069*ss(1.67, 1.77, z), .015)
            * ss(1.68, 1.74, z)*ss(1.863, 1.81, z)*(y < 0))
    tip = 1.539 + .071*H.zig(2.43*sweep+.35)
    inside = ss(.188, .156, np.hypot(x, y-.010))
    c = mix(c, col['lining'], ss(.010, -.004, z-tip) * ss(1.08, 1.18, a)*ss(2.14, 1.53, a))
    c = mix(c, rgb(105, 68, 104), ss(1.665, 1.574, z)*inside)
    return mix(c, rgb(121, 29, 62), .60*ss(1.77, 1.61, z)*ss(.35, .93, N[:, 0])*(y < -.10))


def fur(base, a, z, top, hem, sleeve=False):
    """赤い毛のふち。指先や膝へ向けて山形が回り込む。"""
    t = top + .039 * H.zig(a*(7 if sleeve else 8)/(2*np.pi)+.18)
    b = hem - .036 * H.zig(a*9/(2*np.pi)+.17)
    shade = .46*ss(.60, .09, np.cos(a))
    length = ss(top, hem, z)
    shadow = shade + (.18 if sleeve else .68)*length
    red = mix(col['red'], rgb(136, 34, 66), shadow)
    tuft = .033*H.zig(a*2.07+.63) + .014*np.sin(11*a)
    red = mix(red, col['light'], .32*ss(-.007, .007, z-top+.092-tuft)*(1-shade))
    red = mix(red, col['dark'], .64*ss(.68, .75, np.sin(a))*ss(.30, .79, np.cos(a)))
    m = ss(.002, -.002, z-t) * ss(-.002, .002, z-b)
    return mix(base, red, m)


def suit(P, N):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    a = np.arctan2(x, .012-y)
    front = ss(.012, -.014, y)
    c = mix(col['fluff'], rgb(246, 152, 144), .63*ss(.52, .92, abs(N[:, 0])))
    c = mix(c, rgb(231, 128, 126), .56*ss(-.50, -.93, N[:, 0])*ss(1.01, .82, z))
    # ハイネックから腰まで前後とも赤。胸元の山形は赤の濃淡、ハートは上着に白で印刷する。
    side = ss(.42, .92, abs(N[:, 0]))
    top = mix(rgb(165, 27, 47), rgb(126, 23, 44), .55*side + .16*ss(1.202, 1.127, z))
    bib = np.interp(x, [0, .026, .035, .096], [1.366, 1.342, 1.360, 1.304])
    bib = bib*front + (1.291+.032*H.zig(a*2.1))*(1-front)
    yoke = mix(rgb(190, 44, 62), col['dark'], .40*ss(.045, .090, x) + .20*(1-front))
    yoke = mix(yoke, col['dark'], .82*ss(.000, .004, x-.042-1.38*abs(z-1.377))*front)
    top = mix(top, yoke, ss(-.002, .002, z-bib))
    top = mix(top, rgb(122, 42, 64), ss(1.449, 1.453, z+.22*x))
    top = mix(top, col['light'], .65*ss(.002, -.002, x-.005-.8*(z-1.470))*ss(1.479, 1.477, z)*front)
    top = mix(top, rgb(213, 96, 99), ss(1.503, 1.507, z))
    u = x/.045
    ht = u*u + ((z-1.407)/.029 - .73*np.sqrt(u))**2
    top = mix(top, rgb(127, 28, 52), .85*ss(1.25, 1.13, ht)*front)
    top = mix(top, col['white'], ss(1.04, .94, ht)*front)

    # 腰の切り替えにも赤い生地を通し、裾の山が最も高い位置でも太ももの半ばまで覆う。
    leg = np.arctan2(x-.102, .002-y)
    hem = (HIP[2]+KNEE[2])*.5 - .022*H.zig(leg*10/(2*np.pi))
    waist = 1.113 + .024*H.zig(a*6/np.pi)
    shorts = mix(rgb(161, 29, 47), rgb(122, 22, 44), .53*side + .29*ss(.863, .777, z))
    shorts = mix(shorts, rgb(187, 39, 55), .58*ss(.002, -.002, z-hem-.034))
    shorts = mix(shorts, rgb(119, 23, 43), ss(1.080, 1.085, z))
    cloth = mix(shorts, top, ss(-.002, .002, z-waist))
    shoulder = .140 - .097*ss(1.394, 1.475, z)
    armhole = (z > 1.394)*ss(-.002, .002, x-shoulder)
    cover = ss(-.002, .002, z-hem)*(1-armhole)
    c = mix(c, cloth, cover)
    # 膝のわきの薄い桜色の折り返し
    f = (z-.568)/.045
    k = np.abs(x-.104)-(.018+.016*f)
    knee = line(k, .011*ss(1.08, .12, f)) * ss(-.04, .13, f)*ss(1.05, .79, f)
    c = mix(c, rgb(225, 133, 127), .82*knee*ss(-.048, -.066, y))
    leg = np.arctan2(x-.124, .012-y)
    c = fur(c, leg, z, .449+.055*ss(.86, 1.48, leg), .157)
    toes = np.minimum(abs(x-.091), abs(x-.127))
    return mix(c, rgb(80, 19, 45), line(toes, .0032)*ss(-.126, -.149, y)*ss(.070, .039, z))


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        return expression(P, N)
    if part in ('hair', 'fringe'):
        return hair_colour(part, P, N)
    if part == 'body':
        return suit(P, N)
    if part == 'arm':
        u = x - np.interp(z, [.945, 1.035, 1.220], [.262, .236, .153])
        a = np.arctan2(u, .038-y)
        c = mix(col['fluff'], rgb(252, 143, 135), .43*ss(.68, .96, abs(N[:, 0])))
        c = fur(c, a, z, 1.188+.012*ss(0, 1.4, a), 1.046, True)
        u = x+.14*(z-.930)
        fingers = np.minimum.reduce([abs(u-.246), abs(u-.279), abs(u-.213)])
        return mix(c, rgb(77, 22, 42), line(fingers, .003)*ss(.961, .933, z))
    if part == 'horn':
        bevel = z-1.852+.92*(x-.167)+4.5*(x-.18)**2
        c = mix(C, rgb(154, 84, 81), .84*ss(.012, .008, bevel))
        c = mix(c, rgb(86, 42, 55), .93*ss(-.010, -.017, bevel)+.34*ss(.22, -.62, N[:, 2]))
        c = mix(c, rgb(146, 73, 80), .86*line(bevel-.009, .0021))
        c = mix(c, rgb(181, 104, 67), .76*ss(-.043, .023, y))
        return mix(c, col['tip'], ss(.220, .223, x+.094*(1.805-z)))
    if part == 'wingbone':
        side = ss(.20, .29, x)
        under = ss(.36, -.16, N[:, 2])*(1-side) + ss(.24, -.44, N[:, 0])*side
        tint = mix(col['red'], col['claw'], ss(.43, .48, C[:, 1]))
        c = mix(tint, rgb(77, 18, 41), .90*under*ss(.54, .38, C[:, 1]))
        c = mix(c, rgb(150, 86, 80), .61*ss(.20, .59, C[:, 1])*ss(.1, -.7, N[:, 0]))
        return mix(c, rgb(115, 29, 56), .55*ss(.19, .27, x)*ss(1.47, 1.43, z)*ss(.43, .93, N[:, 1]))
    if part == 'tail':
        c = mix(rgb(87, 26, 45), col['red'], ss(.11, .35, x))
        c = mix(c, rgb(98, 24, 44), .63*ss(.15, -.48, N[:, 2]))
        ridge = (P-TAIL[-1]) @ Arrow().s
        return mix(c, col['light'], .75*ss(.675, .712, y)*line(ridge-.014, .016, .006))
    return C


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    edge = np.minimum(u, 1-u)
    c = mix(base, rgb(158, 54, 88) if side == 'in' else col['red'],
            .89*ss(.19, .16, edge) + .09*ss(.54, .92, v))
    c = mix(c, rgb(72, 17, 39), .83*ss(.065, .024, edge) + .56*ss(.18, .02, v))
    return c, lambda q: np.zeros(len(q)), np.full(len(P), .76)
