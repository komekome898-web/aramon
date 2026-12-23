"""プラント。笑う球根、二対の根、三輪の花と左右に広がる葉。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'leaf'
MOTION = 'plant'
CRISP = True
EXTRA = {'glow': 1.04, 'dim': .72}
SHADE = (.88, .83, .78)
PALETTE = {
    'skin': (255, 248, 209), 'mouth': (108, 46, 58), 'tongue': (176, 54, 72),
    'green': (88, 174, 58), 'root': (120, 94, 57), 'gold': (255, 149, 5),
    'red': (230, 46, 82)
}
TEXEL = {
    'bulb': 1.48, 'tongue': 1., 'crown': 1., 'sprout': .7, 'stalk': .75,
    'root': .78, 'petal': 1.12, 'floret': 1.12, 'pollen': 1.45, 'sepal': 1.,
    'leaf': 1.,
}
BONES = {
    'hips':    (None, (0, 0, .32), (0, 0, .62)),
    'spine':   ('hips', (0, 0, .62), (0, 0, .90)),
    'jaw':     ('hips', (0, -.235, .49), (0, -.33, .41)),
    'crest1':  ('spine', (0, 0, .90), (0, .10, 1.24)),
    'crest2':  ('crest1', (0, .10, 1.24), (0, .065, 1.55)),
    'ear1L':   ('spine', (.08, 0, .84), (.39, -.012, .936)),
    'ear2L':   ('ear1L', (.39, -.012, .936), (.619, -.145, 1.11)),
    'armL':    ('spine', (.10, .06, .832), (.573, .195, .806)),
    'foreL':   ('armL', (.573, .195, .806), (1.20, 0, .58)),
    'thighL':  ('hips', (.11, .117, .205), (.212, .147, .131)),
    'shinL':   ('thighL', (.212, .147, .131), (.327, .251, .037)),
    'footL':   ('shinL', (.327, .251, .037), (.408, .34, .030)),
    'fthighL': ('hips', (.152, -.09, .219), (.218, -.104, .104)),
    'fshinL':  ('fthighL', (.218, -.104, .104), (.328, -.173, .052)),
    'ffootL':  ('fshinL', (.328, -.173, .052), (.55, -.283, .02)),
}
BONE_R = {
    'hips': .21, 'spine': .115, 'jaw': .08, 'crest1': .065, 'crest2': .065,
    'ear1': .065, 'ear2': .075, 'arm': .15, 'fore': .15,
    'thigh': .075, 'shin': .065, 'foot': .06, 'fthigh': .08, 'fshin': .075, 'ffoot': .062,
}


class Smile:
    """球根をくり抜く。上辺は浅い弧、下辺は半楕円。"""

    def bounds(self):
        return np.array([-.219, -.42, .385]), np.array([.219, -.19, .60])

    @staticmethod
    def profile(x, z):
        r = (x / .205) ** 2
        return np.maximum((r + ((z - .577) / .163) ** 2 - 1) * .093,
                          z - .546 - .031 * r)

    def dist(self, x, y, z):
        return np.maximum(self.profile(x, z), y + .224 - .85 * x * x)


class Flower:
    """花軸を基準に四弁を一体で作る。根元で重なり、縁は反り返る。"""

    def __init__(self, center, rotation, lengths, bend):
        self.c = np.array(center)
        self.R = rotation
        self.lengths = lengths  # 上・横・下
        self.bend = bend
        self.scale = lengths[0] / .45

    def pos(self, x, y, z):
        return self.c + self.R @ np.array([x, y, z]) * self.scale

    def bounds(self):
        r = np.array([.49, .385, .495]) * self.scale
        return self.c - r, self.c + r

    def local(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]
        return tuple(a * x + b * y + c * z for a, b, c in self.R.T)

    @staticmethod
    def width(t):
        k = np.clip(t, 0, 1)
        return .309 * (4*k*(1-k)) ** .97 * (1.115 - .24*k) + .026 * (1-k)**3

    def coords(self, x, y, z):
        # t は中心から先まで、u は花弁の軸からの横幅。下の一枚はふっくらと。
        top, side, bottom = self.lengths
        z = z - self.bend*(x/side)**2
        vertical = np.abs(z) > np.abs(x)
        length = np.where(vertical, np.where(z > 0, top, bottom), side)
        t = np.maximum(np.abs(x), np.abs(z)) / length
        u = np.where(vertical, x, z) / length
        u = u * np.where(vertical, np.where(z < 0, .88, 1.055), 1.)
        k = np.clip(t, 0, 1)
        curl = -.48 * k*k + .27 * k**4 + .033*np.sin(2*np.pi*k)
        mid = length * (curl - .39*u*u + .045 * np.abs(u))
        return t, u, y - mid, length, vertical

    def dist(self, x, y, z):
        t, u, h, length, _ = self.coords(*self.local(x, y, z))
        w = self.width(t)
        # 先へ薄くなる楕円断面。軸の左右に浅い折り目を残す。
        thick = .034 + .162*w
        return length * (np.sqrt(u*u + (h / length * w / thick)**2) - w + np.maximum(t-1, 0))


MAIN = Flower((0, .075, 1.548), rot(-9), (.454, .434, .409), .012)
SIDE = Flower((.629, -.184, 1.106), rot(-8, 10.6, 15), (.401, .384, .402), -.019)


class Leaf:
    """中肋に沿ってたわむ葉。表裏に厚みを持たせ、葉縁の切れ込みを作る。"""
    upper = ([.28, .35, .46, .60, .70, .78, .81, .89, .945, .964, 1.035, 1.12, 1.225],
             [.017, .024, .066, .114, .137, .147, .156, .164, .151, .138, .118, .064, 0])
    lower = ([.28, .35, .365, .42, .52, .640, .655, .736, .746, .875, .889, 1.03, 1.14, 1.225],
             [.014, .034, .092, .155, .194, .206, .148, .142, .128, .112, .088, .060, .033, 0])

    def bounds(self):
        return np.array([.27, -.22, .35]), np.array([1.24, .46, 1.03])

    @staticmethod
    def coords(x, y, z):
        t = (x - .28) / .945
        k = np.clip(t, 0, 1)
        mid = .817 - .224*k + .012*np.sin(np.pi*k) + .019*np.sin(2*np.pi*k) - .018*k**7
        v = (z - mid) / .97
        h = y - (.116 + .080*k + .123*np.sin(np.pi*k) - .277*k**3 - .396*v - 1.15*v*v)
        return t, v, h

    def dist(self, x, y, z):
        t, v, h = self.coords(x, y, z)
        # 下の鋸歯は葉先の方向を向く
        s = x + .61*np.minimum(v, 0)
        high = np.interp(x, *self.upper)
        low = np.interp(s, *self.lower)
        radius = np.where(v > 0, high, low)
        thick = .009 + .10*radius + .008*ss(.035, 0, np.abs(v))
        d = np.sqrt(v*v + (h * radius / thick)**2) - radius
        return np.maximum(d, np.maximum(-t, t-1) * .92)


def bulb():
    b = Part('bulb', voxel=.0044, tris=1170, bone='hips')
    b.ball((0, 0, .439), (.376, .354, .325))
    b.cone((0, 0, .628), (0, .007, .797), .209, .101, k=.143)
    b.add(Smile(), k=.005, cut=True, mat='mouth')
    t = Part('tongue', voxel=.0045, tris=202, bone='jaw')
    t.ball((0, -.255, .406), (.207, .080, .120), mat='tongue')
    return b, t


class Bract:
    """球根の額を覆う小葉。半径と高さの両方に沿って弧を描く。"""

    def __init__(self, angle, width, end, reach):
        a = np.radians(angle)
        self.r = np.array([np.sin(a), -np.cos(a), 0])
        self.half_width = width
        self.end, self.reach = end, reach

    def bounds(self):
        tip = self.r*self.reach
        return (np.minimum(0, tip) + [-.105, -.105, self.end-.03],
                np.maximum(0, tip) + [.105, .105, .955])

    def dist(self, x, y, z):
        along = (x*self.r[0] + y*self.r[1] - .04) / (self.reach - .04)
        side = (y*self.r[0] - x*self.r[1]) / self.half_width
        down = (.888 - z) / (.888 - self.end)
        t = (along + down) * .5
        k = np.clip(t, 0, 1)
        height = (along - down - 1.58*k*(1-k))*.156
        w = (1-k) * (.49 + 2.94*k)
        return np.maximum((np.sqrt(side**2 + (height/.034)**2) - w)*.041,
                          .25*np.maximum(-t, t-1))


def crown():
    p = Part('crown', voxel=.005, tris=926, bone='spine')
    p.ball((0, .006, .838), (.159, .151, .067), mat='green')
    for a, width, end, reach in (
        (0, .077, .654, .291), (18, .069, .677, .247),
        (38, .077, .651, .294), (65, .071, .687, .242),
        (90, .069, .706, .214), (114, .074, .677, .255),
        (139, .081, .680, .265), (161, .064, .697, .230),
        (180, .076, .676, .272),
    ):
        p.add(Bract(a, width, end, reach), k=.006, mat='green', mirror=a not in (0, 180))
    p.chain([(.023, .016, .879, .040), (.090, .021, .891, .037), (.119, .04, .927, .014)],
            n=3, k=.008, mat='green', mirror=True)
    return p


def roots():
    # 前の太い根は S 字に。後ろの対は細く、歩いたときに奥行きが見える。
    f = Part('root', voxel=.005, tris=560)
    f.bones = ['hips', 'fthigh', 'fshin', 'ffoot']
    f.chain([(.137, -.079, .220, .078), (.192, -.103, .145, .076),
             (.222, -.112, .099, .069), (.269, -.139, .066, .060),
             (.326, -.171, .055, .049), (.393, -.208, .079, .041),
             (.454, -.235, .098, .032), (.499, -.253, .082, .026),
             (.533, -.273, .039, .014), (.552, -.284, .023, .003)],
            n=4, k=.0035, mat='root')
    r = Part('root', voxel=.0048, tris=416)
    r.bones = ['hips', 'thigh', 'shin', 'foot']
    r.chain([(.096, .11, .214, .053), (.121, .138, .095, .035),
             (.215, .173, .126, .026), (.274, .209, .119, .024),
             (.326, .259, .039, .021), (.371, .307, .019, .013),
             (.408, .34, .030, .003)], n=5, k=.003, mat='root')
    p = Part('sprout', voxel=.005, tris=232, bone='hips')
    p.chain([(.215, .046, .226, .053), (.304, .045, .211, .048),
             (.412, .069, .249, .034), (.489, .078, .235, .024),
             (.561, .09, .189, .003)], n=4, k=.005)
    return f, r, p


def stems():
    c = Part('stalk', voxel=.0058, tris=260)
    c.bones = ['spine', 'crest1', 'crest2']
    c.chain([(0, 0, .84, .063), (0, .067, 1.034, .033), (0, .120, 1.304, .037),
             (0, .124, 1.460, .032), (*MAIN.pos(0, .033, 0), .038)], k=.0035, mat='green')
    s = Part('stalk', voxel=.0058, tris=404)
    s.bones = ['spine', 'ear1', 'ear2']
    s.chain([(.062, 0, .819, .067), (.22, -.026, .860, .042), (.388, -.036, .915, .028),
             (.524, -.056, 1.005, .024), (*SIDE.pos(0, .039, 0), .036)], k=.0035, mat='green')
    p = Part('stalk', voxel=.006, tris=200)
    p.bones = ['spine', 'arm']
    p.chain([(.064, .047, .78, .082), (.184, .076, .793, .076),
             (.295, .132, .823, .033), (.435, .184, .814, .010)], k=.009, mat='green')
    p.cone((.181, .082, .802), (.221, .064, .678), .062, .005, k=.034, mat='green')
    return c, s, p


def flower(f, central):
    bone = 'crest2' if central else 'ear2'
    p = Part('petal' if central else 'floret', voxel=.0058, tris=844 if central else 1660, bone=bone)
    p.add(f, mat='red')
    h = Part('pollen', voxel=.0036, tris=156 if central else 312, bone=bone)
    h.ball(f.pos(0, -.038, 0), np.array([.033, .031, .037])*f.scale, f.R, mat='gold')
    h.ball(f.pos(0, -.036, .101), np.array([.018, .018, .055])*f.scale, f.R, mat='gold')
    for a in ((0, 18) if central else (-18, 0, 18)):
        x = .045 * np.sin(np.radians(a)) / np.sin(np.radians(18))
        h.cone(f.pos(.29*x, -.036, -.02), f.pos(x, -.044, -.112),
               .012*f.scale, .003, k=.003, mat='gold')
    g = Part('sepal', voxel=.004, tris=164 if central else 328, bone=bone)
    g.ball(f.pos(0, .031, 0), np.array([.056, .037, .056])*f.scale, f.R, mat='green')
    for a in ((0, 72, 144) if central else (0, 72, 144, 216, 288)):
        u, v = np.sin(np.radians(a)), np.cos(np.radians(a))
        g.chain([(*f.pos(.018*u, .042, .018*v), .028),
                 (*f.pos(.061*u, .050, .061*v), .022), (*f.pos(.111*u, .039, .111*v), .003)],
                n=3, k=.008, mat='green')
    return p, h, g


def parts():
    leaf = Part('leaf', voxel=.005, tris=688)
    leaf.bones = ['arm', 'fore']
    leaf.add(Leaf(), mat='green')
    return [*bulb(), crown(), *roots(), *stems(), *flower(MAIN, True), *flower(SIDE, False), leaf]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def detail(part, HP, HN, Scales, noise):
    tone = .5 if part in ('bulb', 'petal', 'floret') else .06
    rough = .60 if part in ('pollen', 'sepal', 'stalk') else .75

    def surface(q):
        z = np.zeros(len(q))
        # 葉脈のほかは微細な凹凸を抑え、色面とシルエットを優先。
        if part == 'leaf':
            _, v, _ = Leaf.coords(*q.T)
            ridge = ss(.015, 0., np.abs(v))
            return .0016*ridge, z+1., z+tone, z+rough
        return z, z+1., z+tone, z+rough
    return surface


def rgb(*values):
    return np.array(values) / 255.


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def paint_bulb(P, N):
    x, y, z = P.T
    C = np.broadcast_to(rgb(*PALETTE['skin']), P.shape)
    back = ss(-.05, .22, y)
    # 球根のクリーム色に、下面だけ淡い桃色と砂色の段を入れる。
    light = N[:, 2] - .38*N[:, 1] + .16
    rim = ss(-.56, -.20, N[:, 1]) * (1-back)
    C = mix(C, rgb(210, 198, 155), rim*.68)
    C = mix(C, rgb(246, 172, 156), .69*ss(.204, .097, light))
    C = mix(C, rgb(171, 165, 140), ss(.022, -.010, light))
    C = mix(C, rgb(153, 144, 116), .76*ss(-.41, -.64, light))
    # 背中側は葉の付け根から根元まで黄緑、象牙、こげ茶に切り替わる。
    a = np.arctan2(x, y)
    zigzag = .058 * np.abs(np.arcsin(np.sin(9*a+.23))) / np.pi + .011*np.cos(14*a)
    base = .022 * np.cos(7*a+.22) + .012*np.sin(18*a)
    C = mix(C, rgb(255, 255, 171), back*ss(.24, .32, z))
    C = mix(C, rgb(230, 251, 65), back*ss(.552, .566, z+zigzag))
    C = mix(C, rgb(79, 158, 39), back*ss(.643, .652, z+zigzag*1.6))
    C = mix(C, rgb(152, 144, 110), back*ss(.295, .271, z+.68*base))
    C = mix(C, rgb(73, 61, 38), back*ss(.247, .237, z+base))
    C = mix(C, rgb(45, 39, 26), back*ss(.234, .171, z))
    lip = Smile.profile(x, z)
    C = mix(C, rgb(88, 23, 38), (y < -.15)*ss(.005, .001, lip))
    return mix(C, rgb(*PALETTE['mouth']), (y < -.15)*ss(.001, -.006, lip))


def paint_flower(f, P):
    x, y, z = f.local(*P.T)
    t, u, depth, _, vertical = f.coords(x, y, z)
    v = np.abs(u)
    m = v / np.maximum(f.width(t), .001)
    # 花弁の縁を上から下へ三色に塗り分け、内側には小さなしずく形を残す。
    light = np.where(vertical, .36*np.sign(z) - .46*m, u*2.7)
    rim = mix(rgb(214, 27, 70), rgb(239, 39, 80), ss(-.12, .19, light))
    rim = mix(rim, rgb(168, 24, 60), .85*ss(-.38, -.42, light+.054*np.cos(12*t)))
    rim = mix(rim, rgb(166, 22, 55), .45*ss(.83, .95, m))
    rim = mix(rim, rgb(173, 21, 56), .63*ss(.69, .84, t)*vertical*(z < 0))
    bottom = vertical & (z < 0)
    end = np.where(bottom, .735, .799)
    d = np.minimum(end - t, .585*f.width(t/end) - v)
    d = np.where(bottom, np.maximum(d, .14*(.82-t) - v), d)
    rim = mix(rim, rgb(234, 44, 78), .84*bottom*ss(.055, .008, v)*ss(.99, .70, t))
    edge = u + .064 + .053*np.cos(7*t)
    white = mix(rgb(255, 249, 222), rgb(251, 169, 159), ss(-.01, -.036, edge)*(~vertical)*.75)
    white = mix(white, rgb(221, 138, 136), .84*ss(.034, .0, d)*ss(.47, .13, t))
    # 花芯から横に広がる淡紅の筋
    streak = np.abs(v - t*.134)
    white = mix(white, rgb(191, 85, 100), (~vertical)*ss(.028, .005, streak)*ss(.335, .15, t))
    fold = t - .467 - .04*np.cos(u*59) - .041*np.cos(u*29)
    white = mix(white, rgb(244, 164, 157), .91*bottom*ss(0., .036, fold))
    white = mix(white, rgb(255, 249, 222), bottom*ss(-.03, -.05, fold)*ss(.16, .32, t))
    white = mix(white, rgb(235, 151, 154), .55*ss(.024, 0., d)*ss(.65, .3, t))
    front = mix(rim*.923, rgb(180, 13, 40), .94*ss(-.019, -.005, d))
    front = mix(front, white, ss(.0, .010, d))
    # 裏は赤地の中の菱形と、中心のがくを透かすような淡桃色。
    diamond = np.minimum(.56-t, .188-.34*np.abs(t-.405)-v)
    back = mix(rgb(178, 30, 50), rgb(216, 39, 60), ss(.98, .70, m))
    back = mix(back, rgb(255, 80, 90), .64*ss(-.062, -.014, diamond))
    back = mix(back, rgb(231, 128, 129), ss(-.005, .012, diamond))
    return mix(front, back*.904, ss(-.009, .009, depth))


def paint_leaf(P):
    x, y, z = P.T
    t, v, h = Leaf.coords(x, y, z)
    # 葉表は青緑から若草色へ。葉裏は明るい黄緑を広く残す。
    shade = .83*t + 1.64*v - .10*np.sin(4*np.pi*t)
    front = mix(rgb(85, 180, 73), rgb(53, 130, 91), ss(-.01, .73, shade))
    front = mix(front, rgb(42, 102, 87), ss(.70, 1.08, shade))
    shadow = np.abs(t-.38+.24*v) - .112 - .26*v
    front = mix(front, rgb(38, 93, 77), .92*ss(.018, -.012, shadow))
    back = mix(rgb(85, 187, 62), rgb(97, 214, 46), ss(.16, .84, t + v*2))
    back = mix(back, rgb(66, 154, 53), .58*ss(-.015, -.13, v))
    lower = np.abs(v + .126 - .104*ss(.49, .9, t))
    front = mix(front, rgb(116, 188, 70), .54*ss(.068, .01, lower)*ss(.79, .55, t))
    C = mix(front, back, ss(-.005, .005, h))
    # 中肋、そこから先端に向かって扇状に伸びる側脈
    a = t - np.abs(v)*1.25 + .033*np.sign(v)
    vein = np.abs(np.sin((a - .215)*np.pi*4.25))
    C = mix(C, rgb(30, 96, 59), .29*ss(.15, .01, vein)*ss(.17, .06, np.abs(v)))
    blade = ss(.31, .02, vein)*ss(.15, .05, np.abs(v))
    # 葉脈の片側に面を残し、背面は黄緑の斑をのせる。
    stripe = np.abs(np.sin(42*(t-1.6*v) + np.sin(19*t)))
    fleck = ss(.076, .016, np.abs(v-.087))*ss(.1, .6, t)*ss(.0, .014, h)
    fleck *= .29 + .71*ss(.89, .35, stripe)
    C = mix(C, rgb(164, 237, 66), (.40*blade + .94*fleck*ss(.86, .38, vein))*ss(.26, .35, t))
    C = mix(C, rgb(183, 239, 67), .74*ss(.82, .955, t+v*.87)*ss(0, .01, h))
    C = mix(C, rgb(39, 98, 53), .72*ss(.014, .004, np.abs(v+.009))*ss(1., .46, t))
    return mix(C, rgb(152, 224, 76), .72*ss(.009, .002, np.abs(v))*ss(.99, .5, t))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'bulb':
        return paint_bulb(P, N)
    if part == 'tongue':
        return mix(C, rgb(234, 70, 85), ss(.475, .469, z+1.22*x*x))
    if part in ('petal', 'floret'):
        return paint_flower(MAIN if part == 'petal' else SIDE, P)
    if part == 'pollen':
        # 花粉の粒、上の葯と下の三本で金色の明暗を変える。
        f = MAIN if x.max() < .3 else SIDE
        u, _, v = f.local(x, y, z)
        height = v/f.scale
        bead = ss(.044, .032, np.abs(height))
        C = mix(rgb(205, 77, 3), C, ss(-.57, .30, nz))
        C = mix(C, rgb(255, 226, 26), ss(-.72, -.97, ny)*(.5+.5*bead))
        C = mix(C, rgb(255, 174, 7), .82*ss(.038, .064, height))
        C = mix(C, rgb(255, 237, 55), .86*ss(.007, .001, np.abs(u))*ss(.046, .078, height))
        return mix(C, rgb(255, 255, 161), .9*ss(.32, .68, nz)*bead)
    if part == 'leaf':
        return paint_leaf(P)
    if part == 'crown':
        radial = (x*nx + y*ny) / np.maximum(np.hypot(x, y), .01)
        a = np.abs(np.arctan2(x, -y))
        fold = np.abs(np.sin(a*4.75))
        C = mix(rgb(62, 138, 43), rgb(81, 202, 41), ss(-.3, .55, nz))
        C = mix(C, rgb(61, 136, 41), .66*ss(.71, .90, fold)*ss(.91, .79, z))
        C = mix(C, rgb(115, 224, 45), .67*ss(.97, 1.10, radial + .6*nz))
        sheen = ss(.28, .08, fold)*ss(.704, .804, z)*ss(.918, .84, z)
        C = mix(C, rgb(160, 248, 68), .80*sheen)
        return mix(C, rgb(70, 153, 58), .42*ss(.77, .68, z)*ss(.15, .97, fold))
    if part == 'sepal':
        return mix(rgb(68, 151, 51), rgb(173, 236, 94), ss(.08, .88, nz))
    if part == 'stalk':
        light = .56*nz - .49*ny + .13
        C = mix(rgb(45, 120, 61), rgb(97, 187, 57), ss(-.24, .66, light))
        C = mix(C, rgb(192, 248, 67), .80*ss(.77, .855, light))
        C = mix(C, rgb(123, 203, 60), .59*ss(.36, .91, ny))
        # 中央の茎は縦に光を通し、花の下へ行くほど深緑になる。
        core = mix(rgb(48, 122, 59), rgb(105, 195, 57), ss(.04, .006, x))
        core = mix(core, rgb(51, 118, 72), .89*ss(1.055, 1.081, z-.62*x)*ss(.02, -.55, ny))
        return mix(C, core, ss(.06, .044, x)*ss(.908, .949, z))
    if part == 'root':
        light = .60*nz - .65*ny + .38*nx
        C = mix(rgb(67, 57, 40), rgb(103, 84, 50), ss(.16, .41, light))
        C = mix(C, rgb(138, 111, 62), .69*ss(.62, .83, light)*ss(.135, .078, z))
        return mix(C, rgb(48, 41, 31), .77*ss(.02, .154, y))
    if part == 'sprout':
        return mix(rgb(116, 110, 91), rgb(181, 166, 140), ss(.10, .35, nz))
    return C
