"""ラガモッチー。葉のひさしとサングラス、長いドレッドと金の筒飾り。"""
import numpy as np
from scipy.interpolate import CubicSpline
from sculpt import Part, rot, smoothstep as ss
import mocchi as base
from mocchi import MOTION, sheets

NAME = 'mocchi_ssr'
CRISP = True
EXTRA = {'glow': .72, 'dim': .43}
SHADE = (.89, .83, .79)
PALETTE = {
    'skin': (186, 127, 92), 'deep': (133, 87, 66), 'pale': (215, 159, 111),
    'shorts': (188, 129, 93),
    'crease': (73, 39, 25), 'shirt': (67, 60, 61), 'fold': (43, 37, 38),
    'hem': (34, 26, 27), 'welt': (80, 72, 72),
    'leaf': (87, 159, 85), 'leafd': (25, 79, 45), 'leafl': (138, 215, 95),
    'brow': (78, 126, 40), 'browd': (44, 65, 16), 'browl': (108, 174, 59),
    'shine': (253, 255, 131), 'beak': (255, 185, 73), 'beakd': (251, 145, 47),
    'honey': (255, 217, 118), 'nostril': (72, 29, 9),
    'mouth': (60, 22, 18), 'tongue': (207, 68, 70),
    'frame': (57, 105, 35), 'lens': (61, 83, 31), 'line': (9, 19, 5),
    'gleam': (149, 244, 151), 'eye': (12, 8, 10), 'iris': (82, 48, 29),
    'white': (255, 255, 234), 'hair': (51, 44, 43), 'root': (14, 10, 9),
    'strand': (139, 115, 94), 'gold': (255, 164, 28), 'ochre': (97, 43, 4),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
BONES = {
    **base.BONES,
    'jaw': ('head', (0, -.251, 1.462), (0, -.61, 1.452)),
    'ear1L': ('head', (.481, .030, 1.326), (.611, .020, .698)),
    'ear2L': ('ear1L', (.611, .020, .698), (.718, .055, .329)),
}
BONE_R = {**base.BONE_R, 'ear1': .156, 'ear2': .138}
TEXEL = {'body': 1.14, 'arms': 1.12, 'leaf': 1.04, 'glasses': 2.32, 'beak': 1.56, 'jaw': 1.16}


def mix(c, color, t):
    return base.mix(c, COL[color] if isinstance(color, str) else color, t)


class Solid(Part):
    """輪郭を間引く前に、格子点のすぐ近くでできる極細の三角形を畳む。"""
    def mesh(self, half):
        v, t = super().mesh(half)
        nxt = np.roll(t, -1, axis=1)
        small = np.linalg.norm(v[t]-v[nxt], axis=2) < self.voxel*.025
        a, b = t[small], nxt[small]
        idx = np.arange(len(v))
        np.minimum.at(idx, np.maximum(a, b), np.minimum(a, b))
        t = idx[idx[idx[t]]]
        i, j, k = t.T
        vertices, faces = np.unique(t[(i != j) & (j != k) & (k != i)], return_inverse=True)
        return v[vertices], faces.reshape(-1, 3)


class Body(base.Ovals):
    # 首元でくびれ、頬は左右へ張り、お腹はシャツの裾のあたりが最も広い。
    sections = np.array([
        (.250, .000, .87, -.014), (.279, .245, .89, -.015),
        (.334, .393, .91, -.014), (.406, .459, .912, -.012),
        (.470, .482, .915, -.010),
        (.566, .489, .916, -.009), (.760, .465, .913, -.005),
        (.970, .417, .928, .001), (1.126, .385, .950, .005),
        (1.233, .353, .988, .002), (1.272, .353, .993, -.011),
        (1.327, .391, .986, -.022), (1.386, .413, .982, -.031),
        (1.454, .418, .986, -.037),
        (1.580, .401, 1.000, -.027), (1.710, .366, 1.005, -.012),
        (1.828, .289, 1.035, -.005), (1.926, .169, 1.058, .000),
        (1.957, .000, 1.060, .000),
    ])
    profile = np.c_[sections, np.zeros(len(sections))]

    def bounds(self):
        return np.array([-.51, -.49, .238]), np.array([.51, .48, 1.96])

    def dist(self, x, y, z):
        seat = (x/.356)**2 + ((z-1.437)/.078)**2
        inset = .026*ss(1.16, .38, seat)*ss(-.15, -.29, y)
        return super().dist(x, y-inset, z)


class Leg(base.Leg):
    profile = np.array([
        (.001, .000, 1.42, -.024, .248), (.012, .102, 1.40, -.024, .248),
        (.041, .129, 1.37, -.017, .246), (.072, .126, 1.32, -.010, .243),
        (.118, .149, 1.15, .003, .241), (.199, .184, 1.04, .008, .239),
        (.316, .223, .976, .009, .237), (.430, .246, .955, .007, .240),
        (.509, .239, .945, .006, .241), (.610, .146, .960, .006, .234),
        (.672, .000, 1.00, .009, .226),
    ])

    def bounds(self):
        return np.array([-.02, -.25, .0]), np.array([.51, .26, .68])


class Leaf(base.Leaf):
    """ひさしから尾まで同じ曲面。背側の縁は厚く、腰で体側へ巻き込む。"""
    @staticmethod
    def coords(x, y, z):
        s, radius, e, edge = base.Leaf.coords(x, y, z - .118*ss(.76, .22, z))
        radius -= .040 * np.exp(-((s-.982)/.27)**2)
        # 甲の表が腰より外に来るよう丸みを保ち、先端で小さな尾の上に返す。
        radius += .132 * ss(1.55, 2.096, s)
        return s, radius, e-.009*ss(.85, 1.52, s), edge - .002*ss(-.16, .31, s)


def smile(x):
    return 1.464 + .011 * (np.abs(x)/.36)**2.1


class Bill(base.Bill):
    def dist(self, x, y, z):
        u = x / (.355 if self.lower else .364)
        v = (y + .401 - .112*u*u) / (.205 if self.lower else .209)
        h = z - smile(x)
        if self.lower:
            h = h + .004
            rz = np.where(h > 0, .018, .076)
        else:
            rz = np.where(h > 0, .063 + .068*np.exp(-(x/.158)**2), .017)
        return (np.abs(u)**2.38 + v*v + np.abs(h/rz)**2.52 - 1) * .038


class Palate:
    """口が開くとあごと一緒に回る内側。上端だけは鼻の下に隠す。"""
    def bounds(self):
        return np.array([-.34, -.49, 1.44]), np.array([.34, -.23, 1.72])

    def dist(self, x, y, z):
        f, h = -y - .251, z - smile(x)
        r = .215 - 1.64*x*x - .014*ss(.064, .130, h)
        return np.maximum(np.maximum(np.hypot(f, h) - r, -.005-h), np.maximum(-f, np.abs(x)-.33))


def spectacles(x, z):
    """ややつり上がる角丸の玉型。レンズを顔に沿って曲げる。"""
    h = z - 1.629
    u = (np.abs(x) - .203) / (.167 + .123*h)
    v = (h - .004*u) / (.080 - .012*np.minimum(1, u*u)*(u < 0))
    e = (1 - (np.abs(u)**4.4 + np.abs(v)**3.85)**(1/4.1)) * (.082 + .075*np.abs(u)**6)
    bridge = .023 - np.abs(h - .013) - .34*x*x
    bridge = np.minimum(bridge, .098 - np.abs(x))
    depth = -.467 + 1.046*x*x + .22*h + .74*h*h
    return e, bridge, depth


class Glasses:
    """レンズ・リム・ブリッジを一体で彫る。中央は少しふくらませ、縁を高く残す。"""
    def bounds(self):
        return np.array([-.39, -.53, 1.52]), np.array([.39, -.225, 1.74])

    def dist(self, x, y, z):
        e, b, depth = spectacles(x, z)
        edge = np.maximum(e, b) + .25 * np.maximum(.022-np.abs(e-b), 0)**2/.022
        rim = ss(.027, .014, e)
        eye = np.hypot((np.abs(x)-.230)/.067, (z-1.635)/.067)
        face = depth - .013*rim - .012*ss(1.06, .08, eye)
        d = np.maximum(face-y, y-depth-.026)
        return np.maximum(d, -edge) + np.maximum(.011-np.abs(d+edge), 0)**2/.044


# それぞれの束の中心線は頭から毛先の順。金具は中心の高さと筒の長さ。
LOCKS = [
    ([(.245, -.164, 1.833), (.372, -.210, 1.681), (.418, -.235, 1.498),
      (.459, -.265, 1.207), (.507, -.287, .865)], [(1.119, .145)]),
    ([(.245, -.097, 1.861), (.388, -.118, 1.731), (.455, -.123, 1.607), (.525, -.130, 1.366),
      (.625, -.158, 1.033), (.722, -.155, .664), (.765, -.141, .325)],
     [(1.046, .138), (.437, .131)]),
    ([(.253, -.006, 1.887), (.397, -.022, 1.751), (.474, -.026, 1.641), (.563, -.032, 1.421),
      (.711, -.046, 1.020), (.932, -.040, .470)], [(.872, .128), (.582, .133)]),
    ([(.249, .077, 1.872), (.391, .071, 1.747), (.463, .066, 1.633), (.552, .064, 1.405),
      (.723, .063, .914), (.781, .059, .435)], [(.550, .13)]),
    ([(.239, .146, 1.830), (.377, .157, 1.694), (.515, .153, 1.365),
      (.634, .153, 1.011), (.704, .148, .683), (.659, .166, .424)], [(1.110, .136), (.532, .123)]),
    ([(.232, .203, 1.777), (.361, .219, 1.633), (.427, .232, 1.262),
      (.432, .246, .961), (.457, .240, .716), (.551, .224, .551), (.584, .215, .377)], [(.478, .120)]),
    ([(.253, .217, 1.747), (.363, .278, 1.596), (.416, .328, 1.383),
      (.491, .345, .897)], [(1.170, .138)]),
]


class Lock(Part):
    """中心線と直交する断面をつなぎ、束同士が触れても一本ずつ丸く保つ。"""
    def __init__(self, i, path, cuffs):
        super().__init__('lock'+str(i), voxel=.003, tris=340 if i in (1, 2, 4) else 286)
        self.bones = ['head', 'ear1', 'ear2']
        self.path = np.array(path)
        self.curve = CubicSpline(-self.path[:, 2], self.path, bc_type='natural')
        self.cuffs = [(self.curve(-h), self.axis(-h), width*.5) for h, width in cuffs]

    def axis(self, t):
        a = self.curve(t, 1)
        return a / np.linalg.norm(a, axis=-1, keepdims=True)

    def cuff(self, p):
        # 斜めに下がる束にも、垂直に金の筒をはめる。
        return np.maximum.reduce([r-np.abs((p-center) @ axis) for center, axis, r in self.cuffs])

    def mesh(self, half):
        start, end = -self.path[[0, -1], 2]
        t = np.linspace(start, end, round((end-start)/.006))
        p, d = self.curve(t), self.axis(t)
        r = .045 + .006*ss(-1.24, -1.70, t) - .001*ss(-.64, -.32, t)
        r -= .024*ss(start+.12, start, t)
        # 両端は半球。極だけは単一の頂点にする。
        a = np.arange(1, 10) * np.pi/20
        path = np.vstack([p[0]-np.sin(a[::-1, None])*d[0]*r[0], p,
                          p[-1]+np.sin(a[:, None])*d[-1]*r[-1]])
        axis = np.pad(d, ((len(a), len(a)), (0, 0)), mode='edge')
        radii = np.r_[r[0]*np.cos(a[::-1]), r, r[-1]*np.cos(a)]
        side = np.cross(axis, [0, 1, 0])
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        front = np.cross(axis, side)
        u = np.arange(40) * (2*np.pi/40)
        normal = np.cos(u)[:, None]*side[:, None] + np.sin(u)[:, None]*front[:, None]
        verts = (path[:, None] + radii[:, None, None]*normal).reshape(-1, 3)
        ids = np.arange(len(verts)).reshape(len(path), -1)
        nxt = np.roll(ids, -1, axis=1)
        i, j, k, l = ids[:-1].ravel(), nxt[:-1].ravel(), nxt[1:].ravel(), ids[1:].ravel()
        tris = np.vstack([np.c_[i,j,k], np.c_[i,k,l],
                          np.c_[nxt[0],ids[0],np.full(len(u), len(verts))],
                          np.c_[ids[-1],nxt[-1],np.full(len(u), len(verts)+1)]])
        return np.vstack([verts, p[0]-d[0]*r[0], p[-1]+d[-1]*r[-1]]), tris

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index('hair')] = 1.
        return w


HAIR = [Lock(i, *args) for i, args in enumerate(LOCKS)]
TEXEL.update({p.name: .94 for p in HAIR})
HAIR_BY_NAME = {p.name: p for p in HAIR}


def parts():
    body = Solid('body', voxel=.0066, tris=1900)
    body.bones = base.TRUNK + ['thigh', 'shin', 'foot']
    body.add(Body())
    body.add(Leg(), k=.084, mirror=True)
    body.ball((.263, .059, .050), (.132, .110, .044), k=.024, mirror=True)
    for x, y in ((.179, -.148), (.245, -.171), (.306, -.147)):
        body.ball((x, y, .043), (.045, .053, .042), k=.021, mirror=True)

    arms = Solid('arms', voxel=.0057, tris=776)
    arms.bones = ['chest', 'clav', 'arm', 'fore', 'hand']
    arms.chain([(.343, .030, 1.150, .111), (.424, .038, 1.048, .104),
                (.497, .058, .869, .109), (.540, .051, .687, .103)], n=5, k=.030, mirror=True)
    arms.ball((.540, .045, .681), (.105, .108, .107), k=.025, mirror=True)
    for x, z in ((.486, .627), (.546, .606), (.603, .612)):
        arms.ball((x, .023, z), (.046, .067, .048), k=.027, mirror=True)

    shell = Solid('leaf', voxel=.0064, tris=1480, only=True)
    shell.bones = base.TRUNK
    shell.add(Leaf(), mat='leaf')
    shell.ball((0, .184, .240), (.093, .119, .063), rot(14), k=.036, mat='leaf')

    bill = Solid('beak', voxel=.0032, tris=586, bone='head', only=True)
    bill.add(Bill(False), mat='beak')
    jaw = Solid('jaw', voxel=.0039, tris=768, bone='jaw')
    jaw.add(Bill(True), mat='beakd')
    jaw.add(Palate(), mat='mouth', k=.009)

    glasses = Solid('glasses', voxel=.0024, tris=1000, bone='head', only=True)
    glasses.add(Glasses(), mat='frame')
    glasses.chain([(.362, -.320, 1.654, .018), (.389, -.288, 1.654, .018),
                   (.410, -.208, 1.652, .014), (.427, -.078, 1.643, .012)],
                  k=.009, n=4, mirror=True, mat='frame')
    return [body, arms, shell, bill, jaw, glasses, *HAIR]


def tank_top(x, y, z):
    # 前は深い丸襟。脇から背中へかけて襟ぐりを上げ、裾はお腹に沿って下げる。
    front = ss(.0, -.16, y)
    collar = 1.275 - front * .198 * np.sqrt(np.clip(1-(x/.342)**2, 0, 1))
    hem = .467 + .198*x*x
    distance = collar - z
    scale = np.hypot(1, .58*x/np.sqrt(np.maximum(.342**2-x*x, .002)))
    return distance / (1 + front*(scale-1)), z - hem


JOINTS = np.array([-.410, -.314, -.220, -.116, .013, .198, .385, .600, .828,
                   .994, 1.171, 1.387, 1.625, 1.831])


def joint(x, s):
    u = s - .19*x*x*np.tanh(5*s)
    i = np.searchsorted(JOINTS, u)
    a = u - JOINTS[np.maximum(i-1, 0)]
    b = u - JOINTS[np.minimum(i, len(JOINTS)-1)]
    return np.where(np.abs(a) < np.abs(b), a, b)


def nostril(x, y):
    return np.hypot((np.abs(x)-.065)/.010, (y+.523)/.016)


def displace(part, P, N):
    x, y, z = P.T
    if part == 'body':
        neck, hem = tank_top(x, y, z)
        edge = np.minimum(neck, hem)
        return .009*ss(-.011, .019, edge) + .003*ss(.035, .020, edge)*ss(.0, .012, edge)
    if part == 'beak':
        return -.006*ss(1.45, .15, nostril(x, y))*ss(1.51, 1.55, z)
    if part == 'leaf':
        s, _, e, edge = Leaf.coords(x, y, z)
        return -.0045*ss(.021, .0, np.abs(joint(x, s)))*ss(edge, edge+.02, e)
    if part in HAIR_BY_NAME:
        band = HAIR_BY_NAME[part].cuff(P)
        return .005*ss(-.003, .005, band)
    return np.zeros(len(P))


def paint_leaf(P, C):
    x, y, z = P.T
    s, _, e, edge = Leaf.coords(x, y, z)
    d = joint(x, s)
    front = ss(.21, -.085, s)
    rim = ss(edge+.005, edge-.002, e)
    # 葉の各段に丸い明部を置き、節の手前だけ細い照りを引く。
    c = mix(C, 'leafl', .95*ss(.695, .105, s) + .25*ss(.012, .085, np.abs(d)))
    c = mix(c, 'leafl', .60*ss(.36, .01, np.hypot(x, s-1.09)))
    c = mix(c, 'leafd', .22*ss(1.30, 1.907, s))
    c = mix(c, 'shine', .35*ss(.48, .16, s))
    c = mix(c, 'leafl', .42*ss(.54, .28, s))
    c = mix(c, 'brow', front)
    c = mix(c, 'browl', front*(.26 + .47*ss(-.48, -.10, s)))
    dark = mix(COL['leafd'], 'browd', front)
    c = mix(c, 'leafl', rim*(.51-.15*front))
    c = mix(c, 'leafl', .19*ss(.235, .008, np.abs(x))*ss(.04,.08,np.abs(d)))
    c = mix(c, 'brow', rim*front)
    c = mix(c, 'browl', rim*front*.49*ss(.02, edge, e))
    c = mix(c, 'shine', (.24+.21*front)*ss(.012, .004, np.abs(d+.014))*(1-rim))
    c = mix(c, dark, (.76+.18*front)*ss(.018-.007*front, .003, np.abs(d))*(1-rim))
    c = mix(c, dark, .97*ss(.017, .006, np.abs(e-edge)))
    c = mix(c, dark, .69*ss(.027, .006, e))
    # ひさしの上の点と、反り返る右縁に沿った光。
    spot = np.hypot((x+.139)/.025, (s+.454+.45*(x+.139))/.017)
    arc = np.hypot((x-.155)/.119, (e-.099+.015*np.cos(x*19))/.010)
    c = mix(c, 'shine', ss(1.18, .78, np.minimum(spot, arc))*ss(-.18, -.30, s))
    return mix(c, 'leafd', .93*ss(2.020, 2.122, s)*ss(.319, .247, y))


def paint_glasses(P, N):
    x, y, z = P.T
    a, h = np.abs(x), z - 1.635
    e, _, depth = spectacles(x, z)
    # つるからリムまでつながる緑のセル。内側に濃い縁、上側に反射。
    c = mix(COL['frame'], 'line', .57*ss(.3, -.72, N[:, 2]))
    c = mix(c, 'browl', .53*ss(.1, .78, N[:, 2]))
    c = mix(c, 'shine', .92*ss(.53, .85, N[:, 2])*ss(-.22, -.31, y))
    c = mix(c, 'line', .95*ss(.008, .003, np.abs(e-.018))*ss(-.20, -.30, y))
    # 透けて見える瞳と茶の虹彩。レンズと一体の曲面なので横からもずれない。
    lens = mix(COL['lens'], 'browl', .10*ss(.05, -.05, h))
    lens = mix(lens, 'line', .40*ss(.034, .018, e))
    flare = np.where(x > 0, .128 + .62*h - a, a - .294 - .53*h)
    lens = mix(lens, 'gleam', np.where(x > 0, .91, .38)*ss(-.004, .003, flare))
    u = a - .230
    r = np.hypot(u/.067, h/.068)
    iris = mix(COL['eye'], 'iris', .24*ss(.01, -.021, h))
    iris = mix(iris, 'iris', .89*ss(-.017, -.024, h+1.3*u*u-.003*np.cos(100*u)))
    iris = mix(iris, 'eye', ss(.82, .97, r))
    glint = np.hypot(u+.003, h-.036)
    iris = mix(iris, 'white', ss(.017, .012, glint))
    lens = mix(lens, iris, ss(1.025, .965, r))
    return mix(c, lens, ss(.017, .021, e)*ss(.013, .0, y-depth))


def paint_hair(part, P, N, noise):
    edge = HAIR_BY_NAME[part].cuff(P)
    z = P[:, 2]
    # 髪は縮れた短い繊維、筒は軸方向に走る反射と両端の細い輪。
    theta = np.arctan2(N[:, 1], N[:, 0])
    grain = .65*noise(P*[53, 53, 69]) + .35*noise(P*92)
    curl = np.sin(theta*3 + z*109 + 11*grain)
    stripe = np.abs(N[:, 0]-.50)
    light = ss(.93, .13, stripe)
    c = mix(COL['root'], 'hair', .12 + .80*light + .34*grain)
    c = mix(c, 'strand', (.10 + .60*light)*ss(.42, .83, grain+.17*curl))
    c = mix(c, 'root', .6*ss(.38, .13, grain+.16*curl))
    c = mix(c, 'root', .36*ss(.038, .001, -edge) + .51*ss(.80, .987, np.abs(N[:, 0])))
    sheen = np.cos(4*theta+.06)
    gold = mix(COL['ochre'], 'gold', .28 + .34*sheen + .58*light + .36*(grain-.47))
    gold = mix(gold, 'shine', .96*ss(.58, .95, np.cos(6*theta-.8)))
    gold = mix(gold, 'white', .93*ss(.145, .026, stripe))
    gold = mix(gold, 'ochre', .91*ss(.006, .0015, np.abs(edge-.016)))
    gold = mix(gold, 'shine', .91*ss(.007, .0025, np.abs(edge-.007)))
    gold = mix(gold, 'ochre', .66*ss(.005, -.001, edge))
    return mix(c, gold, ss(-.003, .002, edge))


def paint_shirt(x, y, z):
    neck, hem = tank_top(x, y, z)
    side = ss(.22, .48, x)
    c = mix(COL['shirt'], 'fold', .76*side + .16*ss(.95, 1.16, z))
    # 下腹の丸さに沿う折り返しと、脇から短く入るしわ。
    fold = np.abs(hem-.113-.12*x*x)
    c = mix(c, 'fold', .62*ss(.020, .009, fold)*ss(.46, .24, x))
    c = mix(c, 'fold', .51*ss(.175,.094,hem))
    c = mix(c, 'welt', .36*ss(.016, .005, np.abs(hem-.082-.195*x*x)))
    for level, angle, width in ((.14, .28, .029), (.28, -.13, .027), (.47, .36, .022)):
        line = hem - level - angle*(x-.36)
        w = width*ss(.205, .431, x)
        c = mix(c, 'fold', .9*ss(w+.007, w-.002, np.abs(line))*ss(.21,.33,x))
    cuff = np.minimum(neck, hem*.54)
    c = mix(c, 'welt', .44*ss(.009, .002, np.abs(cuff-.034)))
    c = mix(c, 'fold', .80*ss(.030, .024, cuff))
    c = mix(c, 'hem', .96*ss(.007, .002, np.abs(cuff-.024)) + ss(.008, .0, cuff))
    return c, ss(-.004, .003, np.minimum(neck, hem))


def paint_body(P, N, C):
    x, y, z = P.T
    front = ss(-.04, -.26, y)
    c = mix(C, 'pale', .24*ss(.37, .09, x)*ss(.94, 1.26, z))
    c = mix(c, 'deep', .25*ss(-.20, -.71, N[:, 2]) + .34*ss(.29, .40, x)*ss(1.52, 1.34, z))
    chin = np.hypot(x/.190, (z-1.259-1.13*x*x)/.027)
    c = mix(c, 'deep', .64*ss(1.03, .84, chin)*front)
    c = mix(c, 'deep', .31*ss(1.397, 1.300, z)*ss(1.230,1.290,z)*ss(.21,.39,x))
    c = mix(c, 'deep', .38*ss(1.66, 1.73, z)*front)
    # 毛束の下の生え際。
    root = ss(-.207, -.148, y)*ss(1.255, 1.35, z)*ss(.238, .295, x)
    c = mix(c, 'root', root)
    # タンクトップの下は脚と同じ茶色のボトム。脚の付け根で縁を切り替える。
    c = mix(c, 'deep', .32*ss(.38, .05, z))
    c = mix(c, 'pale', .28*ss(.03, .22, z)*ss(.42, .33, z)*ss(.09, .31, x))
    hip = z - .280 - .61*x*x
    shorts = ss(-.005, .008, hip)*ss(.60, .53, z)
    c = mix(c, 'shorts', .82*shorts)
    c = mix(c, 'deep', .74*ss(.009, -.003, hip)*ss(-.106, -.008, hip)*ss(.32, .22, x)*ss(-.014, -.108, y))
    c = mix(c, 'pale', (.08 + .51*ss(-.06,.12,y))*ss(.52, .28, z))
    c = mix(c, 'deep', .34*ss(.26, .11, np.hypot(x-.261, z-.361))*ss(.06, .22, y))
    c = mix(c, 'deep', .44*ss(.34, .04, z)*ss(.20, .085, x))
    c = mix(c, 'deep', .31*ss(.70, .93, N[:, 0])*ss(.48, .26, z))
    c = mix(c, 'deep', .40*ss(.065, .023, np.abs(hip))*ss(.14, .24, y))
    # 指先と、歩いた時だけ見える暗い足裏。
    toes = np.minimum(np.abs(x-.213+.14*z), np.abs(x-.278+.12*z))
    c = mix(c, 'crease', .92*ss(.010, .003, toes)*ss(.074,.042,z)*ss(-.136,-.170,y))
    c = mix(c, 'crease', .64*ss(.019, .009, z))
    c = mix(c, 'deep', .33*ss(.18, .04, z)*ss(.04, -.08, y))
    shirt, t = paint_shirt(x, y, z)
    return mix(c, shirt, t)


def paint_arms(P, N, C):
    x, y, z = P.T
    c = mix(C, 'deep', .62*ss(.19, -.58, N[:, 0]) + .52*ss(.87, 1.15, z))
    c = mix(c, 'pale', .21*ss(.1, .77, N[:, 0]) + .12*ss(.11, -.075, y))
    c = mix(c, 'deep', .53*ss(.76,1.0,np.abs(N[:, 0])) + .34*ss(.64,.56,z))
    h = np.clip((z-.554)/.073, 0, 1)
    u = x + .010*h*h
    gap = np.minimum(np.abs(u-.520), np.abs(u-.576))
    grip = ss(.642, .610, z)*(.81+.19*ss(.09, .012, y))
    c = mix(c, 'pale', .51*ss(.008, .003, np.abs(gap-.010))*grip)
    return mix(c, 'crease', .95*ss(.009-.003*h, .002, gap)*grip)


def paint(part, P, N, C, noise):
    if part in HAIR_BY_NAME:
        return paint_hair(part, P, N, noise)
    if part == 'body':
        return paint_body(P, N, C)
    if part == 'arms':
        return paint_arms(P, N, C)
    if part == 'leaf':
        return paint_leaf(P, C)
    if part == 'glasses':
        return paint_glasses(P, N)

    x, y, z = P.T
    h = z - smile(x)
    if part == 'beak':
        d = nostril(x, y)
        c = mix(C, 'honey', .54*ss(.044, .097, h))
        c = mix(c, 'beakd', .50*ss(.025, .002, h))
        spot = np.hypot((x+.131)/.014, (y+.552)/.012)
        c = mix(c, 'white', .66*ss(1.25, .76, spot)*ss(.02,.049,h))
        c = mix(c, 'mouth', ss(.004, -.004, h)*ss(.339, .303, np.abs(x)))
        c = mix(c, 'honey', ss(1.6, 1.12, d)*ss(.051, .077, h))
        return mix(c, 'nostril', ss(1.04, .68, d)*ss(.054, .083, h))
    c = mix(COL['beakd'], 'beak', .57*ss(-.065, -.033, h))
    c = mix(c, 'mouth', ss(-.011, -.005, h)*ss(.337, .304, x))
    tongue = np.hypot(x/.180, (y+.503)/.082)
    return mix(c, 'tongue', ss(1., .78, tongue)*ss(-.007, .0, h)*ss(.05, .02, h))


def detail(part, HP, HN, Scales, noise):
    rough = {'beak': .48, 'jaw': .61, 'leaf': .56, 'glasses': .60}.get(part, .73)

    def f(q):
        h = np.zeros(len(q))
        r = np.full(len(q), rough)
        if part in HAIR_BY_NAME:
            edge = HAIR_BY_NAME[part].cuff(q)
            band = ss(-.002, .004, edge)
            grain = noise(q*[47, 47, 72])
            h = (.006*grain + .005*noise(q*107))*(1-band)
            h += band*(.0009*grain + .0018*ss(.006, .0, np.abs(edge-.007)))
            return h, .68+.32*np.maximum(band, grain), grain, .78-.47*band
        if part == 'leaf':
            x, y, z = q.T
            s, _, e, edge = Leaf.coords(x, y, z)
            h = -.002*ss(.017, .0, np.abs(joint(x, s)))*ss(edge, edge+.016, e)
        if part == 'body':
            neck, hem = tank_top(*q.T)
            h = -.0014*ss(.007, .0, np.abs(np.minimum(neck, hem*.54)-.024))
            r += .15*ss(.0, .025, np.minimum(neck, hem))
        return h, np.ones(len(q)), np.full(len(q), .5), r
    return f
