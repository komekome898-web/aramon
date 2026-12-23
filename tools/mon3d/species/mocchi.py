"""モッチー。丸い頬とお腹、額から背中、尾先まで続く葉の甲。"""
import numpy as np
from scipy.interpolate import CubicSpline
from sculpt import Part, rot, smoothstep as ss

NAME = 'mocchi'
MOTION = 'chubby'
CRISP = True
EXTRA = {'glow': 1.02, 'dim': .56}
SHADE = (.93, .60, .73)
PALETTE = {
    'skin': (255, 130, 160), 'deep': (255, 69, 105), 'pale': (255, 184, 209),
    'leaf': (93, 152, 90), 'leafd': (37, 96, 65), 'leafl': (147, 224, 111),
    'brow': (78, 110, 39), 'browd': (48, 67, 24), 'browl': (108, 157, 68),
    'beak': (255, 175, 56), 'beakd': (255, 143, 63), 'honey': (252, 207, 91),
    'mouth': (80, 29, 23), 'tongue': (205, 64, 80), 'nostril': (156, 61, 15),
    'eye': (65, 37, 41), 'iris': (91, 54, 59), 'rim': (38, 18, 22),
    'white': (255, 249, 234), 'crease': (173, 43, 67),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}

BONES = {
    'hips':   (None,    (0, .02, .56), (0, .02, .72)),
    'spine':  ('hips',  (0, .02, .74), (0, .02, .96)),
    'chest':  ('spine', (0, .02, .98), (0, .02, 1.22)),
    'neck':   ('chest', (0, .02, 1.26), (0, .0, 1.40)),
    'head':   ('neck',  (0, .0, 1.42), (0, -.075, 1.90)),
    'jaw':    ('head',  (0, -.255, 1.48), (0, -.62, 1.475)),
    'thighL': ('hips',  (.23, .02, .54), (.245, -.04, .31)),
    'shinL':  ('thighL', (.245, -.04, .31), (.25, .03, .10)),
    'footL':  ('shinL', (.25, .03, .10), (.255, -.20, .05)),
    'clavL':  ('chest', (.25, .0, 1.20), (.39, .015, 1.16)),
    'armL':   ('clavL', (.39, .015, 1.16), (.525, .03, .92)),
    'foreL':  ('armL',  (.525, .03, .92), (.585, .02, .73)),
    'handL':  ('foreL', (.585, .02, .73), (.606, .01, .60)),
}
BONE_R = {
    # 腹の正中線は腰・背骨と両腿で支える。片方の膝だけが引っ張らないようにする。
    'hips': .32, 'spine': .31, 'chest': .282, 'neck': .245, 'head': .40, 'jaw': .1,
    'thigh': .206, 'shin': .145, 'foot': .170, 'clav': .16, 'arm': .145, 'fore': .13, 'hand': .115,
}
TEXEL = {'body': .95, 'arms': 1., 'leaf': 1.06, 'eyes': 3.2, 'beak': 1.76, 'jaw': 1.22}
TRUNK = ['hips', 'spine', 'chest', 'neck', 'head']


class Ovals:
    """楕円断面の半径の二乗をつなぎ、両端までなめらかに丸める。"""
    def __init__(self):
        p = self.profile
        self.radius2 = CubicSpline(p[:, 0], p[:, 1]**2)
        self.axis = CubicSpline(p[:, 0], p[:, 2:])

    def dist(self, x, y, z):
        scale, cy, cx = np.moveaxis(self.axis(z), -1, 0)
        radial = (x-cx)**2 + ((y-cy) / scale)**2
        return (radial - self.radius2(z)) / np.sqrt(4 * radial + self.radius2(z, 1)**2 + .001)


class RoundBody(Ovals):
    # z、半幅、奥行きと半幅の比、前後の中心
    sections = np.array([
        (.273, .000, .90, -.020), (.301, .247, .91, -.021),
        (.360, .405, .93, -.018), (.500, .490, .918, -.013),
        (.710, .519, .925, -.009), (.875, .518, .909, -.005),
        (1.065, .493, .890, .001), (1.190, .454, .874, .005),
        (1.255, .432, .881, -.002), (1.285, .441, .867, -.010),
        (1.365, .489, .843, -.019), (1.505, .512, .850, -.024),
        (1.650, .495, .852, -.020), (1.760, .442, .852, -.013),
        (1.860, .339, .869, -.006), (1.925, .207, .900, .000),
        (1.960, .000, .907, .000),
    ])
    profile = np.c_[sections, np.zeros(len(sections))]

    def bounds(self):
        return np.array([-.53, -.51, .244]), np.array([.53, .50, 1.96])

    def dist(self, x, y, z):
        # くちばしの付け根を頬に収める。下あごが開くときに口角も内側に隠す。
        seat = (x/.396)**2 + ((z-1.455)/.073)**2
        inset = .044 * ss(1.12, .48, seat) * ss(-.15, -.29, y)
        return super().dist(x, y-inset, z)


class Leg(Ovals):
    # 足裏から膝、丸い腰まで。最後の列は左右の中心。
    profile = np.array([
        (.001, .000, 1.41, -.031, .243), (.012, .104, 1.39, -.030, .243),
        (.036, .126, 1.36, -.029, .243), (.066, .128, 1.31, -.024, .239),
        (.110, .138, 1.19, -.005, .234), (.190, .172, 1.03, .005, .233),
        (.310, .210, .97, .007, .230), (.408, .227, .94, .008, .234),
        (.490, .220, .93, .008, .239), (.610, .144, .97, .009, .235),
        (.672, .000, 1.0, .009, .228),
    ])

    def bounds(self):
        return np.array([.006, -.24, .0]), np.array([.47, .23, .68])


class Leaf:
    """額から頭を回って背中を下る距離 s で、葉の反りと縁を一緒に造形する。"""
    # 道のり、背骨からの高さ、外縁までの幅
    profile = np.array([
        (-.68, .489, .355), (-.43, .489, .350), (-.15, .496, .339),
        (.00, .500, .334), (.28, .495, .342), (.57, .478, .358),
        (.785, .461, .360), (1.02, .441, .341), (1.23, .477, .360),
        (1.49, .509, .383), (1.65, .497, .362), (1.80, .455, .310),
        (1.93, .404, .225), (2.02, .330, .132), (2.08, .251, .069),
        (2.12, .186, .000), (2.14, .152, -.053),
    ])
    section = CubicSpline(profile[:, 0], profile[:, 1:])
    joints = np.array([-.414, -.308, -.215, -.118, .02, .223, .466, .684,
                       .911, 1.118, 1.322, 1.528, 1.730, 1.911])

    def bounds(self):
        return np.array([-.405, -.54, .14]), np.array([.405, .54, 2.04])

    @staticmethod
    def coords(x, y, z):
        # 頭は極座標、背中は高さ。境目で接線がそろう。
        h = z - 1.50
        s = np.where(h >= 0, .5 * np.arctan2(y, h), np.pi/4 - h)
        t = np.clip(s, -.68, 2.14)
        radius, width = np.moveaxis(Leaf.section(t), -1, 0)
        # 額のU字と、先が丸く尖る尾。e は縁から内側への距離。
        e = width - np.hypot(x, .88 * np.minimum(s + .164, 0))
        e /= np.hypot(1, Leaf.section(t, 1)[..., 1])
        e = np.minimum(e, 2.12 - s)
        edge = .096 + .028 * ss(.03, -.46, s)
        return s, radius, e, edge

    def dist(self, x, y, z):
        s, radius, e, edge = self.coords(x, y, z)
        # 中央から左右へ丸く回り込み、包んだ縁は一段高くする。
        r = np.where(z >= 1.50, np.hypot(y, z - 1.50), y)
        bend = (.56 + .28 * ss(.06, .70, s)) * x*x + .58*x**4
        rim = ss(-.020, .059, e) * ss(edge + .016, edge - .046, e)
        crown = radius - bend + .026 * rim
        # 尾先は腹の下へ巻き込むので、前後に厚みを残して丸める。
        curl = ss(1.79, 2.10, s)
        thickness = .118 + .030 * curl
        d = np.maximum(r - crown, radius - bend - thickness - r)
        # 縁の外側、裏側とも面を丸める。
        k = .055 + .040 * curl
        return np.maximum(d, -e) + np.maximum(k - np.abs(d + e), 0)**2 / (4*k)


def smile(x):
    return 1.487 + .008 * (np.abs(x) / .4)**3


class Bill:
    """頬に沿って後ろへ回る、扁平なくちばし。上下の合わせ目を同じ曲線で作る。"""
    def __init__(self, lower):
        self.lower = lower

    def bounds(self):
        return np.array([-.42, -.69, 1.365]), np.array([.42, -.05, 1.63])

    def dist(self, x, y, z):
        width = .396 if self.lower else .405
        u = x / width
        v = (y + .404 - .081 * u*u) / (.225 if self.lower else .220)
        h = z - smile(x)
        if self.lower:
            h = h + .006
            rz = np.where(h > 0, .018, .072)
        else:
            rz = np.where(h > 0, .064 + .060 * np.exp(-(x/.187)**2), .018)
        return (u*u + v*v + np.abs(h/rz)**2.45 - 1) * .035


class Palate:
    """あごの軸に沿った丸い口の奥。口を開けると、頬に隠れていた内側が回り出る。"""
    def bounds(self):
        return np.array([-.365, -.49, 1.47]), np.array([.365, -.233, 1.72])

    def dist(self, x, y, z):
        f, h = -y - .255, z - smile(x)
        r = .216 - 1.135*x*x
        return np.maximum(np.maximum(np.hypot(f, h) - r, -.006-h), np.maximum(-f, np.abs(x)-.365))


EYE = np.array([.292, -.368, 1.655])
EYE_ROT = rot(-14, 0, 32)


def parts():
    b = Part('body', voxel=.0076, tris=2950)
    b.bones = TRUNK + ['thigh', 'shin', 'foot']
    b.add(RoundBody())
    # 短い脚を下腹の丸みに溶かし、指先だけをそっと分ける。
    b.add(Leg(), k=.090, mirror=True)
    for x, y in ((.180, -.152), (.240, -.171), (.300, -.152)):
        b.ball((x, y, .048), (.046, .053, .044), k=.021, mirror=True)

    a = Part('arms', voxel=.0065, tris=1080)
    a.bones = ['chest', 'clav', 'arm', 'fore', 'hand']
    a.chain([(.357, .024, 1.186, .117), (.458, .026, 1.066, .107),
             (.553, .035, .881, .106), (.590, .045, .691, .096)], n=5, k=.023, mirror=True)
    a.ball((.589, .038, .682), (.101, .106, .103), k=.024, mirror=True)
    for x, z in ((.530, .635), (.592, .611), (.647, .612)):
        a.ball((x, .009, z), (.044, .064, .048), k=.024, mirror=True)

    # 縁の光沢が左右で異なる一枚甲。中央を分割しない。
    g = Part('leaf', voxel=.0064, tris=2140, only=True)
    g.bones = TRUNK
    g.add(Leaf(), mat='leaf')
    g.ball((0, .202, .226), (.078, .101, .058), rot(22), k=.032, mat='leaf')

    u = Part('beak', voxel=.0038, tris=900, bone='head')
    u.add(Bill(False), mat='beak')
    j = Part('jaw', voxel=.004, tris=1060, bone='jaw')
    j.add(Bill(True), mat='beakd')
    j.add(Palate(), mat='mouth', k=.009)
    e = Part('eyes', voxel=.002, tris=570, bone='head')
    e.ball(EYE, (.072, .024, .066), EYE_ROT, mat='eye', mirror=True)
    return [b, a, g, u, j, e]


def sheets():
    return []


def mix(c, color, t):
    if isinstance(color, str):
        color = COL[color]
    return c + (color - c) * np.clip(t, 0, 1)[:, None]


def joint_distance(x, s):
    # 節は端にいくほど少し下がり、側縁の手前で止まる。
    u = s - .21 * x*x * np.tanh(5*s)
    i = np.searchsorted(Leaf.joints, u)
    return np.minimum(np.abs(u - Leaf.joints[np.maximum(i-1, 0)]),
                      np.abs(u - Leaf.joints[np.minimum(i, len(Leaf.joints)-1)]))


def nostril(x, y):
    return np.hypot((x - .065) / .0105, (y + .546) / .016)


def displace(part, P, N):
    x, y, z = P.T
    if part == 'beak':
        return -.006 * ss(1.4, .1, nostril(x, y)) * ss(1.52, 1.56, z)
    if part == 'eyes':
        # 上を少し細くした卵形。
        u, _, h = ((P - EYE) @ EYE_ROT).T
        return -.004 * np.sin(h * 29) * (u/.072)**2
    if part == 'leaf':
        s, _, e, edge = Leaf.coords(x, y, z)
        return -.005 * ss(.025, .0, joint_distance(x, s)) * ss(edge, edge+.025, e)
    return np.zeros(len(P))


def paint_leaf(P, C):
    x, y, z = P.T
    s, _, e, edge = Leaf.coords(x, y, z)
    d = joint_distance(x, s)
    front = ss(.2, -.1, s)
    rim = ss(edge+.004, edge-.004, e)
    # 背中は青みの緑、額は黄緑。節ごとに中央が淡く膨らんで見える塗り。
    c = mix(C, 'leafd', .16 * ss(1.15, 1.84, s))
    c = mix(c, 'leafl', .88 * ss(.73, .13, s) + .08 * ss(.012, .088, d))
    c = mix(c, 'leafl', .28 * ss(.25, .01, np.hypot(x, s-1.00)))
    c = mix(c, 'brow', front)
    c = mix(c, 'browl', front * (.30 + .43 * ss(-.5, -.1, s)))
    dark = mix(COL['leafd'], 'browd', front)
    c = mix(c, 'leafl', .18 * ss(.013, .020, d) * ss(.033, .023, d) * (1-rim))
    c = mix(c, dark, .60 * ss(.014, .004, d) * (1-rim))
    c = mix(c, dark, .84 * ss(.023, .006, np.abs(e-edge)))
    c = mix(c, 'brow', rim * front * ss(.0, .028, edge-e))
    c = mix(c, 'leafl', (.19 - .11*front) * rim * ss(.01, .05, e) * ss(edge, edge-.04, e))
    c = mix(c, dark, .57 * ss(.030, .007, e))
    # 原画の額の縁にある、小さな照りと細長い照り。
    spot = np.hypot((x+.144)/.024, (s+.458+.44*(x+.144))/.015)
    arc = np.hypot((x-.177)/.112, (e-.102+.014*np.cos(x*21))/.010)
    shine = ss(1.18, .78, np.minimum(spot, arc)) * ss(-.19, -.31, s)
    c = mix(c, 'leafl', .91 * shine)
    return mix(c, 'browd', .86 * ss(1.87, 2.11, s) * ss(.273, .137, y))


def paint_arms(P, N, C):
    x, y, z = P.T
    c = mix(C, 'deep', .25 * ss(.05, .13, y) + .08 * ss(.70, .56, z) +
            .55 * ss(.14, -.52, N[:, 0]) + .18 * ss(.83, 1.18, z))
    c = mix(c, 'pale', .52 * ss(-.41, .88, N[:, 0]) * ss(.59, .96, z))
    c = mix(c, 'pale', .24 * ss(.07, -.06, y) * ss(.58, .78, z))
    # 丸い指に沿って溝を反らし、手の裏側に回るほど薄くする。
    t = np.clip((z-.568)/.059, 0, 1)
    u = x + .010*t*t - .002*t
    line = np.minimum(np.abs(u-.563), np.abs(u-.621))
    grip = ss(.633, .615, z) * ss(.090, .008, y)
    c = mix(c, 'pale', .44 * ss(.007, .002, np.abs(line-.009)) * grip)
    return mix(c, 'crease', .95 * ss(.009-.003*t, .002, line) * grip)


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'leaf':
        return paint_leaf(P, C)
    if part == 'eyes':
        u, _, h = ((P - EYE) @ EYE_ROT).T
        boundary = h + .011 - 1.8*u*u - .003 * np.cos(96*u+.47)
        c = mix(C, 'iris', ss(.002, -.003, boundary))
        c = mix(c, 'rim', ss(.84, .96, np.hypot(u/.072, h/.066)))
        return mix(c, 'white', ss(.018, .014, np.hypot(u+.008, h-.045)))
    if part == 'beak':
        h = z - smile(x)
        c = mix(C, 'honey', .58 * ss(.060, .015, h))
        c = mix(c, 'beakd', .52 * ss(.022, .005, h))
        c = mix(c, 'mouth', ss(.007, -.002, h) * ss(.373, .340, x))
        d = nostril(x, y)
        c = mix(c, 'honey', ss(1.51, 1.15, d) * ss(.065, .089, h))
        return mix(c, 'nostril', ss(1.04, .69, d) * ss(.064, .092, h))
    if part == 'jaw':
        h = z - smile(x)
        c = mix(COL['beakd'], 'beak', .50 * ss(-.061, -.028, h))
        c = mix(c, 'mouth', ss(-.012, -.006, h) * ss(.373, .340, x))
        return mix(c, 'tongue', ss(1., .75, np.hypot(x/.195, (y+.512)/.091)) * ss(-.006, .0, h) * ss(.05, .02, h))
    if part == 'arms':
        return paint_arms(P, N, C)
    # 腹は頬より少し淡く、顎下と足もとは桜色を濃くする。
    c = mix(C, 'deep', .80 * ss(.35, .058, z) * ss(.15, -.04, y) + .12 * ss(-.05, .32, y))
    c = mix(c, 'deep', .32 * ss(.16, .040, np.hypot(x-.38, z-1.42)) * ss(-.06, -.26, y))
    c = mix(c, 'pale', .10 * ss(.36, .16, x) * ss(.31, .52, z) * ss(1.24, 1., z))
    c = mix(c, 'pale', .41 * ss(.75, .97, N[:, 0]) * ss(.23, .53, z))
    c = mix(c, 'pale', .62 * ss(1.48, 1.80, z) * ss(-.21, .11, y))
    c = mix(c, 'deep', .16 * ss(-.1, -.58, N[:, 2]) * ss(.15, .28, z))
    c = mix(c, 'deep', .21 * ss(1.27, 1.45, z) * ss(-.16, -.40, y))
    chin = np.hypot(x/.191, (z-1.266-1.19*x*x)/.027)
    c = mix(c, 'deep', .22 * ss(1.12, .59, chin) * ss(-.23, -.35, y))
    c = mix(c, 'pale', .23 * ss(.72, .37, z) * ss(.24, .41, z) * ss(-.12, -.37, y))
    c = mix(c, 'deep', .36 * ss(.24, .11, np.hypot(x-.266, z-.376)) * ss(.06, .23, y))
    # 内側はやわらかい三角の影、外側は細い指の境目。
    tip = ss(.063, .034, z) * ss(-.144, -.174, y)
    inner = np.abs(x + .19*z - .213)
    outer = np.abs(x + .19*z - .275)
    c = mix(c, 'crease', .51 * ss(.028, .006, inner + .29*z) * tip)
    c = mix(c, 'crease', .91 * ss(.009, .002, outer) * tip)
    # 足裏には歩きの絵にある淡い肉球。
    toe = np.hypot((np.abs(x-.24)-.065)/.021, (y+.134)/.031)
    pad = np.minimum(np.hypot((x-.24)/.078, (y+.032)/.052), np.hypot((x-.24)/.022, (y+.146)/.032))
    return mix(c, 'pale', .80 * ss(1.08, .88, np.minimum(toe, pad)) * ss(.027, .012, z))


def detail(part, HP, HN, Scales, noise):
    rough = {'eyes': .57, 'beak': .45, 'jaw': .62, 'leaf': .51}.get(part, .52)

    def f(q):
        h = np.zeros(len(q))
        if part == 'leaf':
            x, y, z = q.T
            s, _, e, edge = Leaf.coords(x, y, z)
            h = -.002 * ss(.017, .0, joint_distance(x, s)) * ss(edge, edge+.016, e)
        r = np.full(len(q), rough)
        if part == 'body':
            # 丸い胸元の照りは、光の向きや見る角度に合わせて移動する。
            x, y, z = q.T
            r -= .34 * ss(-.18, -.32, y) * ss(.76, .96, z) * ss(1.25, 1.18, z)
        return h, np.ones(len(q)), np.full(len(q), .5), r
    return f
