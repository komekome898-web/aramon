"""天翔ける鳥将。黒馬、紺青の小札鎧、風をはらんだ紅の外套。"""
import numpy as np
from scipy.spatial import cKDTree

import centaur as base
from centaur import MOTION, Profile
from sculpt import Blade, Part, rot, smoothstep as ss


NAME = 'oki_ssr'
CRISP = True
EXTRA = {'glow': .49, 'dim': .53, 'bound': 1.75}
SHADE = (.36, .34, .43)
PALETTE = {
    'skin': (209, 115, 76), 'warm': (145, 65, 43), 'light': (251, 172, 119),
    'fur': (55, 51, 52), 'furd': (23, 20, 23), 'hoof': (64, 53, 56),
    'hair': (41, 40, 46), 'black': (12, 10, 16), 'white': (255, 249, 232),
    'steel': (45, 64, 92), 'blue': (85, 117, 156), 'ink': (13, 19, 34),
    'silver': (165, 193, 221), 'belt': (65, 57, 74), 'rim': (127, 119, 119),
    'beak': (226, 134, 126), 'lip': (101, 46, 51),
    'red': (128, 5, 25), 'wine': (36, 1, 10), 'scarlet': (203, 12, 38),
    'gold': (189, 119, 41), 'bronze': (74, 37, 16), 'sun': (255, 220, 135),
    'pole': (71, 21, 24), 'teal': (46, 117, 119), 'deep': (12, 38, 48),
    'aqua': (108, 181, 179),
}
TEXEL = {'head': 3.75, 'beak': 2.15, 'hair': 1.38, 'crown': 1.7, 'beard': 1.24,
         'horse': .86, 'grip': 1.62, 'free': 1.19, 'armor': 1.64,
         'shoulder': 1.6, 'skirt': 1.3, 'central': 1.38, 'spear': 1.47,
         'cape': 1.14, 'tail': 1.12, 'cuff_r': 1.52, 'cuff_l': 1.52}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}


def mix(a, b, t):
    if isinstance(b, str):
        b = COL[b]
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def bell(x, w):
    return np.exp(-(x / w) ** 2)


def unit(a):
    return a / np.linalg.norm(a, axis=-1, keepdims=True).clip(1e-9)


# 槍を握る手と腰に添える手を別々に曲げる。骨名と親子関係は共通のまま。
GRIP = np.array((.366, -.249, .843))
# 突きのときに石突が肩当ての上を通るよう、前へ倒して構える。
TILT = rot(16, 11.25, 0)
ELBOW_R = np.array((.297, -.159, 1.183))
ELBOW_L = np.array((.341, -.136, 1.238))
WRIST_R = np.array((.347, -.221, .925))
WRIST_L = np.array((.161, -.239, 1.014))
FLIP = np.array([-1, 1, 1])
BONES = {
    **base.BONES,
    'jaw': ('head', (0, -.286, 1.685), (0, -.397, 1.628)),
    'clavL': ('bust', (.103, -.16, 1.458), (.232, -.142, 1.443)),
    'armL': ('clavL', (.232, -.142, 1.443), ELBOW_L),
    'foreL': ('armL', ELBOW_L, WRIST_L),
    'handL': ('foreL', WRIST_L, (.084, -.254, .948)),
    'toolL': ('handL', (.10, -.26, .965), (.10, -.26, 1.945)),
    'armR': ('clavR', (-.232, -.142, 1.443), ELBOW_R * FLIP),
    'foreR': ('armR', ELBOW_R * FLIP, WRIST_R * FLIP),
    'handR': ('foreR', WRIST_R * FLIP, GRIP * FLIP),
    'toolR': ('handR', GRIP * FLIP, (GRIP + TILT[:, 2]) * FLIP),
    'tail1': ('hips', (0, .687, 1.059), (.018, .867, .877)),
    'tail2': ('tail1', (.018, .867, .877), (.079, .946, .609)),
    'tail3': ('tail2', (.079, .946, .609), (.118, 1.019, .285)),
    'cape1': ('bust', (0, -.05, 1.54), (.02, .23, 1.492)),
    'cape2': ('cape1', (.02, .23, 1.492), (.14, .59, 1.362)),
}
BONE_R = {**base.BONE_R, 'cape1': .33, 'cape2': .3}


def horse():
    b = base.horse()
    b.tris = 1780
    b.xf = ((0, 0, 0), (.96, 1., 1.034))
    # 球節の飾り毛と、裾の広がる蹄
    for x, y in ((.165, .554), (.122, -.154)):
        b.ball((x, y + .009, .142), (.076, .083, .081), k=.013, mat='fur', mirror=True)
        b.add(Profile([(.001, x, y - .024, .085, .101), (.013, x, y - .024, .086, .103),
                       (.087, x, y - .005, .069, .080), (.101, x, y, .061, .065)], 2.3),
              k=.005, mat='hoof', mirror=True)
    return b


def face():
    # 額から頬へ幅を広げ、目尻の下で丸く返す。目・眉の起伏は displace へ。
    h = Part('head', voxel=.00245, tris=600, bone='head')
    h.add(Profile([(1.612, 0, -.219, .038, .062), (1.65, 0, -.215, .082, .101),
                   (1.708, 0, -.207, .114, .119), (1.751, 0, -.202, .121, .125),
                   (1.804, 0, -.194, .111, .134), (1.842, 0, -.189, .096, .124),
                   (1.88, 0, -.182, .063, .086), (1.899, 0, -.178, .018, .041)], 2.34))
    h.ball((.117, -.175, 1.734), (.012, .024, .03), k=.008, mirror=True)
    h.ball((.074, -.267, 1.725), (.045, .048, .042), k=.027, mirror=True)
    # 鸚鵡のように鉤に曲がる上嘴と、可動の下嘴
    k = Part('beak', voxel=.0022, tris=226, bone='head')
    k.add(Profile([(1.633, 0, -.408, .002, .006), (1.653, 0, -.385, .026, .04),
                   (1.681, 0, -.356, .059, .068), (1.693, 0, -.351, .068, .067),
                   (1.717, 0, -.347, .051, .055), (1.749, 0, -.334, .027, .04),
                   (1.761, 0, -.322, .014, .014)], 1.47), mat='beak')
    j = Part('lower', voxel=.003, tris=96, bone='jaw')
    j.add(Profile([(1.633, 0, -.361, .007, .018), (1.641, 0, -.353, .031, .042),
                   (1.669, 0, -.325, .052, .067), (1.689, 0, -.305, .054, .056)], 1.8),
          mat='beak')

    r = Part('hair', voxel=.003, tris=396, bone='head')
    r.ball((0, -.153, 1.789), (.121, .126, .139), mat='hair')
    r.ball((0, -.306, 1.728), (.145, .121, .129), k=.006, cut=True)
    r.ball((0, -.231, 1.870), (.093, .078, .049), rot(18), k=.01, mat='hair')
    r.add(Blade((0, -.264, 1.883), (0, -.321, 1.823), .075, .007, .034, .006, (0, -.7, .7)),
          k=.025, mat='hair')
    r.ball((.077, -.241, 1.783), (.055, .106, .065), k=.005, cut=True, mirror=True)
    r.ball((0, -.156, 1.919), (.037, .043, .038), k=.012, mat='hair')
    c = Part('crown', voxel=.0025, tris=118, bone='head')
    c.add(Profile([(1.911, 0, -.158, .039, .046), (1.936, 0, -.158, .044, .050),
                   (1.943, 0, -.156, .063, .045), (1.975, 0, -.155, .077, .04),
                   (1.992, 0, -.155, .081, .039)], 2.9), mat='steel')
    c.ball((0, -.155, 2.058), (.128, .18, .082), cut=True, k=.004)

    b = Part('beard', voxel=.00343, tris=186, bone='head')
    for path in (
        [(.089, -.218, 1.707, .021, .024), (.082, -.244, 1.624, .031, .036),
         (.098, -.313, 1.538, .019, .02), (.11, -.351, 1.448, .002, .003)],
        [(0, -.282, 1.654, .054, .032), (0, -.317, 1.609, .035, .034),
         (0, -.361, 1.540, .022, .025), (0, -.397, 1.415, .002, .002)]):
        for a, d in zip(path, path[1:]):
            b.add(Blade(a[:3], d[:3], a[3], d[3], a[4], d[4], (0, -1, .2)),
                  k=.008, mat='hair', mirror=bool(a[0]))
    return h, k, j, r, c, b


def armor():
    a = Part('armor', voxel=.0049, tris=708, soft=.002)
    a.bones = ['waist', 'bust', 'neck']
    # 胴は一枚の殻にし、首まわりから腰まで覆う。
    a.add(Profile([(1.012, 0, -.167, .145, .161), (1.133, 0, -.172, .15, .173),
                   (1.194, 0, -.173, .144, .162), (1.242, 0, -.17, .169, .178),
                   (1.327, 0, -.166, .194, .192), (1.429, 0, -.156, .195, .18),
                   (1.49, 0, -.16, .188, .162), (1.519, 0, -.164, .15, .136),
                   (1.549, 0, -.169, .117, .116), (1.625, 0, -.182, .106, .103),
                   (1.662, 0, -.194, .089, .086)]), mat='steel')
    a.add(Profile([(1.097, 0, -.17, .165, .19), (1.119, 0, -.17, .171, .194),
                   (1.138, 0, -.17, .157, .184), (1.196, 0, -.17, .157, .184),
                   (1.213, 0, -.17, .17, .192), (1.235, 0, -.17, .166, .185)], 2.26),
          k=.004, mat='belt')
    a.box((0, -.355, 1.159), (.064, .013, .035), round=.008, k=.003, mat='belt')
    a.chain([(.127, -.254, 1.512, .018), (.133, -.214, 1.61, .029),
             (.116, -.132, 1.64, .026), (.087, -.076, 1.641, .025),
             (0, -.051, 1.64, .023)], n=5, k=.007, mat='steel', mirror=True)
    a.chain([(.169, -.217, 1.52, .027), (.166, -.158, 1.609, .031),
             (.121, -.079, 1.624, .034), (0, -.031, 1.594, .04)],
            n=5, k=.007, mat='red', mirror=True)
    return a


def arms():
    g = Part('grip', voxel=.004, tris=470, only='R')
    g.bones = ['arm', 'fore', 'hand']
    g.chain([(.158, -.15, 1.444, .068), (.230, -.146, 1.431, .083),
             (.256, -.15, 1.346, .07), (.274, -.157, 1.276, .067), (*ELBOW_R, .052),
             (.312, -.177, 1.109, .046), (*WRIST_R, .037),
             (.353, -.236, .889, .04)], n=4, k=.017)
    g.ball((.272, -.183, 1.317), (.058, .051, .079), rot(-9, -14), k=.015)
    g.ball(GRIP + (-.016, .018, .003), (.052, .049, .067), rot(25, 8), k=.012)
    for z, r in ((.046, .019), (.016, .018), (-.012, .017), (-.038, .015)):
        line = [GRIP + rot(34) @ TILT @ (x, y, z + dz) for x, y, dz in
                ((.016, .032, 0), (.038, .004, .002), (.033, -.023, 0),
                 (.003, -.034, -.004), (-.018, -.026, -.007))]
        g.chain([(*p, r) for p in line], n=2, k=.0035)
    g.chain([(*(GRIP + rot(34) @ t), r) for t, r in
             [((-.041, .012, .055), .024), ((-.041, -.027, .032), .021),
              ((-.021, -.043, -.002), .016)]], n=3, k=.006)
    a = Part('free', voxel=.004, tris=430, only=True)
    a.bones = ['arm', 'fore', 'hand']
    a.chain([(.155, -.15, 1.446, .068), (.228, -.143, 1.431, .088),
             (.276, -.138, 1.351, .078), (.313, -.139, 1.298, .069), (*ELBOW_L, .055),
             (.289, -.165, 1.17, .048), (*WRIST_L, .037), (.133, -.251, .99, .039)],
            n=4, k=.016)
    a.ball((.297, -.167, 1.325), (.062, .057, .098), rot(0, -32), k=.019)
    a.ball((.105, -.258, .974), (.052, .031, .048), rot(0, 35), k=.012)
    a.chain([(.115, -.259, 1.007, .022), (.071, -.264, 1.014, .019),
             (.035, -.255, .988, .013), (.03, -.247, .978, .008)], n=3, k=.004)
    for i in range(4):
        x, z = .08 + .018 * i, .972 - .012 * i
        a.chain([(x + .029, -.265, z + .018, .017), (x, -.271, z, .016),
                 (x - .038, -.25, z - .024 + .004 * i, .012),
                 (x - .047, -.236, z - .028 + .005 * i, .006)], n=2, k=.004)
    return g, a


# 曲面の表裏を縁でつなぐ。焼き付けでは、湾曲させる前の位置で鋲や縁取りを描く。
class Surface(Part):
    def __init__(self, name, count, material, **kwargs):
        super().__init__(name, voxel=.0012, tris=count, **kwargs)
        self.material = material
        self.p, self.f, self.uv = [], [], []

    def material_weights(self, P, names):
        W = np.zeros((len(P), len(names)))
        W[:, names.index(self.material)] = 1.
        return W

    def add_grid(self, p, u, v, thickness, center=False):
        n = unit(np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1)))
        if center:
            n[0, :, 0] = 0
        a, b = (p + sign * thickness * n for sign in (1, -1))
        offset = sum(map(len, self.p))
        self.p.extend([a.reshape(-1, 3), b.reshape(-1, 3)])
        for side in (1, -1):
            self.uv.append(np.c_[u.ravel(), v.ravel(), np.full(u.size, side)])
        q = np.arange(u.size).reshape(u.shape) + offset
        tri = quads(q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:])
        self.f.extend([tri, tri[:, ::-1] + u.size])
        for edge in (q[:, 0], q[-1, :], q[::-1, -1], *([] if center else [q[0, ::-1]])):
            i, j = edge[:-1], edge[1:]
            self.f.append(quads(j, i, i + u.size, j + u.size))

    def mesh(self, half=False):
        v = np.vstack(self.p)
        if self.uv:
            PARAMS[self.name] = cKDTree(v), np.vstack(self.uv)
        return v, np.vstack(self.f)

    def rings(self, grid):
        m, n, _ = grid.shape
        i = sum(map(len, self.p))
        q = np.arange(m*n).reshape(m, n) + i
        r = np.roll(q, -1, axis=1)
        self.p.append(np.vstack([grid.reshape(-1, 3), grid[0].mean(0), grid[-1].mean(0)]))
        self.f.extend([quads(q[:-1], r[:-1], r[1:], q[1:]),
                       np.c_[r[0], q[0], np.full(n, i + m*n)],
                       np.c_[q[-1], r[-1], np.full(n, i + m*n + 1)]])


def quads(a, b, c, d):
    return np.vstack([np.c_[a.ravel(), b.ravel(), c.ravel()],
                      np.c_[a.ravel(), c.ravel(), d.ravel()]])


PARAMS = {}


def param(name, p):
    tree, uv = PARAMS[name]
    d, j = tree.query(p, k=4)
    w = 1 / (d + .00001)
    return (np.einsum('ij,ijk->ik', w, uv[j]) / w.sum(1)[:, None]).T


def grid(m, n):
    return np.meshgrid(np.linspace(0, 1, m), np.linspace(0, 1, n), indexing='ij')


def plates():
    s = Surface('shoulder', 412, 'steel', bone='arm')
    u, v = grid(66, 62)
    f = v*2 - 1
    x = .116 + .337*u + .044*f*f*(1-u) - .075*f*f*u**4
    y = -.157 + (.168 + .014*np.sin(np.pi*u) - .051*u**3)*f
    z = 1.584 - .015*u - .144*u**3 + .067*bell(u, .127)
    z -= (.131 - .032*u - .05*u**3)*f**2
    z += .061*u**4*f*f
    # 挙手時は上腕ごと回し、構えた時の傾きの分だけ取り付け角を戻す。
    pivot = np.asarray(BONES['armL'][1])
    plate = np.stack((x, y, z-.013), -1)
    plate = (plate-pivot) @ (rot(-8) @ rot(0, -8)) + pivot
    s.add_grid(plate, u, v, .013)

    # 草摺は中央の一枚と、大腿の外へ流れる左右の二枚。
    c = Surface('central', 146, 'steel', bone='waist')
    u, v = grid(39, 105)
    x = u*(.079 + .004*np.sin(np.pi*v) - .015*v**9)
    y = -.349 - .068*np.sin(v*1.94) + .014*u*u
    z = 1.114 - .392*v + .029*u**3*v**6
    c.add_grid(np.stack((x, y, z), -1), u, v, .011, center=True)

    t = Surface('skirt', 258, 'steel', bone='waist')
    u, v = grid(52, 110)
    x = .119 + .199*v**.81 + (u-.5)*(.109 + .016*v) + .011*np.sin(v*3.4)
    y = -.319 + .132*v**1.9 + (u-.5)*(.074+.11*v) - .064*np.sin(np.pi*v) + .064*(u-.5)**2
    z = 1.115 - .447*v + .085*(u-.39)*v - .012*bell(u-.48, .41)*v**8
    t.add_grid(np.stack((x, y, z), -1), u, v, .012)
    return s, c, t


def cuff_frame(right):
    e, w = (ELBOW_R, WRIST_R) if right else (ELBOW_L, WRIST_L)
    d = unit(w - e)
    a = unit(np.cross([0, 1, 0], d))
    return e, w - e, a, np.cross(d, a)


def cuff(right):
    e, d, a, b = cuff_frame(right)
    p = Surface('cuff_r' if right else 'cuff_l', 220, 'steel',
                bone='fore', only='R' if right else True)
    rows = [(.226, .065), (.244, .074), (.316, .074), (.337, .07), (.38, .068),
            (.82, .053), (.907, .05), (.927, .056), (1.006, .056), (1.019, .046)]
    if not right:
        rows += [(1.04, .054), (1.148, .064), (1.184, .054)]
    t, r = np.array(rows).T
    h = np.linspace(t.min(), t.max(), 98)
    angle = (np.arange(48) + (np.arange(len(h)) % 2)[:, None]*.5) * np.pi / 24
    p.rings((e + h[:, None]*d)[:, None, :] + np.interp(h, t, r)[:, None, None] *
            (a*np.cos(angle)[..., None] + b*np.sin(angle)[..., None]))
    return p


# 槍の断面。s は握りを原点とした長さ、外刃の反りと内刃の突起を別々に決める。
EDGE = np.array([(.666, -.018, .021, .019), (.73, -.035, .027, .023),
                 (.787, -.033, .037, .022), (.841, -.023, .049, .018),
                 (.924, -.022, .062, .018), (.981, -.058, .064, .019),
                 (1.013, -.018, .063, .016), (1.09, .000, .056, .014),
                 (1.152, -.002, .04, .011), (1.214, -.012, .017, .008),
                 (1.256, -.016, -.014, .002)])


def spear():
    p = Surface('spear', 446, 'pole', bone='tool', only='R')

    def tube(rows, power, sides):
        z, lo, hi, depth = np.array(rows).T
        h = np.unique(np.r_[z, np.linspace(z[0], z[-1], int((z[-1]-z[0])/.0028))])
        a, b, r = [np.interp(h, z, f)[:, None] for f in (lo, hi, depth)]
        phase = np.arange(sides)*2*np.pi/sides
        # 長い直線状の柄は輪を半刻みずらし、面を減らした後も丸い断面を保つ。
        if power == 1:
            phase = phase + (np.arange(len(h)) % 2)[:, None] * np.pi/sides

        def ridge(q):
            return np.sign(q) * np.abs(q)**power

        x = .5 * (b + a + (b - a)*ridge(np.cos(phase)))
        y = r * ridge(np.sin(phase))
        height = np.where(h < 0, h, .948*h)
        g = np.stack([x, y, np.broadcast_to(height[:, None], x.shape)], axis=2)
        p.rings(g @ TILT.T + GRIP)

    tube([(z, -r, r, r) for z, r in
          [(-.881, .001), (-.822, .022), (-.809, .017), (-.8, .021), (-.79, .014),
           (-.22, .015), (.018, .018), (.613, .02), (.622, .024), (.634, .022),
           (.643, .028), (.654, .023), (.688, .037), (.713, .03), (.751, .024)]], 1., 28)
    tube(EDGE, 1.58, 40)
    tube([(.552, -.051, -.049, .001), (.637, -.067, -.047, .011),
          (.697, -.066, -.04, .014), (.729, -.055, -.02, .015),
          (.766, -.039, .014, .022), (.803, -.013, .02, .013)], 1.29, 24)
    return p


def cape():
    # 肩口から後方へ広がり、稜線の裏で折り返す一枚の外套。
    # 袖側、中央、吹き上げられた側で波の高さと裾の返しを違える。
    u, v = grid(137, 109)
    a = 2*u - 1
    x = .073 + .634*a
    out = ss(.18, .95, a)
    edge = ss(.80, 1., abs(a))
    center = bell(x, .23)
    arch = bell(abs(x)-.258, .15)
    crest = 1.595 + .203*arch - .058*center + out*.077
    crest += .068*bell(abs(a)-.866, .123) - (.105 - .194*out)*edge
    hem = 1.336 + .008*center + .008*arch - .132*out
    hem += .023*np.cos(10*x) + ss(.655, .99, abs(a))*(.103 + .047*out)
    # 襟の内側は細いひだ、肩の先からは滑らかに大きなうねりを作る。
    t = np.minimum(1, v/.48)
    spread = 1-(1-t)**1.32
    y0 = -.044 - .089*a*a
    depth = .523 + .123*a*a - .046*a
    px = (.181*a)*(1-spread) + x*spread
    py = y0*(1-t) + depth*t
    pz = (1-ss(0, 1, t))*(1.619-.032*a*a) + ss(0, 1, t)*crest
    pz -= .078*center*np.sin(np.pi*t)
    folds = 5.6*np.pi*t+.89*np.cos(6*a)
    pz += (.011+.013*center)*np.sin(folds)*np.sin(np.pi*t)
    # 横に広がるほど稜線と裾を離し、表と裏は全周を縁で縫い合わせる。
    f = np.maximum(0, (v-.48)/.52)
    ww = np.sin(np.pi*f)
    px += .02*np.sin(5.4*a)*ww + .02*a*np.sin(f*2.9*np.pi)
    px -= .077*edge*a*ss(.24, 1, f)
    py += (.042-.016*center)*np.sin(3.62*np.pi*f + .25*ww*np.cos(7*a)) - (.064 + .046*out)*f
    pz += (hem - crest)*f + .021*ww*np.cos(a*9) + .031*out*ww*np.sin(8*f+4*a)
    s = Surface('cape', 1290, 'red', only=True)
    s.bones = ['bust', 'cape1', 'cape2']
    s.add_grid(np.stack([px, py, pz], -1), u, v, .0075)
    return s


def parts():
    return [horse(), armor(), *plates(), *arms(), cuff(True), cuff(False),
            *face(), spear(), cape()]


def plume(name, path, facing, res, sag, **kw):
    # 弓なりの芯に沿って両側へ羽弁を広げる。
    p = np.array(path)
    if name != 'pinion':
        # 馬体から出た尾の中心を通るよう、長い羽弁の先を内へ戻す。
        t = np.clip((1.055 - p[:, 2])/.88, 0, 1)
        p[:, 0] = .82*p[:, 0] - .084*ss(.0, .84, t) - .012
        p[:, 2] += .118*t
        p[:, 1] += (.041 if name == 'cover' else .0)*ss(.13, .4, t)
        if name == 'tuft':
            p[:, 1] += np.array([-.04, .045, .048])
            p[:, 2] -= .028
    w = unit(np.cross(np.gradient(p[:, :3], axis=0), facing))
    ab = [p[:, :3] + side*w*p[:, 3:] for side in (-1, 1)]
    return dict(name=name, a=ab[0], b=ab[1], top=None, scallop=0, sag=sag,
                res=res, out='teal', inn='deep', facing=facing, **kw)


def sheets():
    fs = []
    tail = ['tail1', 'tail2', 'tail3']
    # 最も長い一枚と、内側へ重なる短い一枚。左右の羽根はやや外へ反る。
    for name, path in (
        ('tail', [(.014, .675, 1.028, .039), (.033, .848, .901, .052),
                  (.102, .922, .675, .081), (.152, .987, .402, .07),
                  (.164, 1.04, .18, .002)]),
        ('cover', [(.012, .684, 1.06, .019), (.028, .867, .978, .051),
                   (.078, .975, .835, .067), (.119, 1.009, .703, .056),
                   (.143, 1.032, .598, .002)])):
        fs.append(plume(name, path, (0, 1, .29), (5, 8), .023, bones=tail, only=True))
    for s in (1, -1):
        for i, (dx, dy, z, w) in enumerate(((.088, .933, .32, .051), (.143, .989, .466, .052),
                                           (.207, .931, .584, .042), (.216, .87, .729, .04))):
            h = 1.052 - z
            path = [(.013 + .023*s, .68, 1.054, .02),
                    (.022 + .055*s, .826, 1.01, w*.8),
                    (.041 + h*.08 + dx*.52*s, .882+i*.009, 1.039 - .43*h, w),
                    (.036 + h*.155 + dx*.81*s, (dy+.92)*.5, z+.20*h, w*.66),
                    (.073 + h*.17 + dx*s, dy, z, .001)]
            # 風下の羽先は一度下げ、薄く反らせる。
            if s == 1 and i in (1, 2, 3):
                dx = (.105, .176, .102)[i-1]
                path[2] = (path[2][0]+dx*.37, .90, path[2][2], w*1.25)
                path[3] = (path[3][0]+dx*.74, 1.028, z+.131*h, w*.99)
                path[4] = (path[4][0]+dx, 1.135, z+(.04 if i == 2 else -.022), .002)
            fs.append(plume('tail', path, (.42*s, 1, .17), (3, 7 if s > 0 else 6), .016, bones=tail, only=True))
        for i in range(2):
            fs.append(plume('tuft', [(.009, .758, 1.074, .016),
                                     (.019 + .035*s, .836+.034*i, 1.055-.017*i, .022),
                                     (.024 + (.079+.01*i)*s, .857+.042*i, 1.011-.031*i, .001)],
                            (.22*s, 1, .48), (3, 4), .008, bones=tail, only=True))
    for side, forms in (('R', [
            [(.345, -.13, 1.05, .013), (.371, -.079, 1.172, .025), (.371, -.046, 1.286, .002)],
            [(.366, -.188, .966, .01), (.405, -.139, 1.041, .021), (.419, -.084, 1.111, .001)]]),
            (True, [
            [(.315, -.152, 1.12, .016), (.432, -.126, 1.134, .027), (.53, -.139, 1.222, .002)],
            [(.226, -.197, 1.03, .01), (.316, -.16, 1.02, .018), (.39, -.13, 1.041, .001)] ])):
        for path in forms:
            fs.append(plume('pinion', path, (.34, 1, 0), (3, 5), .006, bone='fore', only=side))
    return fs


# 目頭から目尻に向けて、上まぶたを急な弧、下まぶたを丸い弧にする。
def eyes(x):
    u = np.clip((x-.029)/.065, 0, 1)
    arc = np.maximum(np.sin(np.pi*u), 0)
    top = 1.748 + .035*u + .002*arc
    bottom = 1.748 + .035*u - .031*np.maximum(np.sin(np.pi*u**1.14), 0)**.62
    brow = np.interp(x, [.003, .016, .035, .064, .091, .115, .124],
                     [1.754, 1.754, 1.765, 1.797, 1.804, 1.83, 1.841])
    return top, bottom, brow


def displace(part, P, N):
    x, y, z = P.T
    if part == 'head':
        top, bottom, brow = eyes(x)
        curve = bell(z-brow, .014) * ss(.001, .023, x)
        socket = bell(z-.5*(top+bottom), .025) * ss(.018, .034, x) * ss(.115, .088, x)
        return (.015*curve - .007*socket) * ss(-.205, -.27, y)
    if part == 'hair':
        a = np.arctan2(x, y+.163)
        return .00135*np.cos(24*a + 13*z)*ss(1.932, 1.88, z)
    return np.zeros(len(x))


def visage(P, N, C):
    x, y, z = P.T
    top, low, brow = eyes(x)
    front = ss(-.21, -.263, y)
    gate = front*ss(.026, .032, x)*ss(.097, .092, x)
    C = mix(C, 'warm', .65*ss(.2, -.74, N[:, 2]) + .36*ss(-.227, -.144, y))
    C = mix(C, 'light', front*(.27*bell(z-1.816, .04) + .31*bell(z-1.711, .022)))
    C = mix(C, 'warm', front*(.62*bell(x-.006, .003)*bell(z-1.77, .023) +
                              .87*bell(z-.5*(top+low), .038)*bell(x-.062, .052)))
    C = mix(C, [.265, .094, .052], .78*bell(z-.5*(top+low), .032)*bell(x-.064, .049)*front)
    C = mix(C, 'black', .8*ss(-.011, .001, z-low)*ss(.013, .003, z-top)*gate)
    eye = ss(.001, -.001, z-top)*ss(-.001, .002, z-low)*gate
    C = mix(C, 'white', eye)
    d = np.hypot((x-.056)/.0193, (z-1.755-.15*(x-.056))/.022)
    C = mix(C, [.018, .062, .055], eye*ss(1.08, .96, d))
    C = mix(C, [.015, .351, .284], eye*ss(.97, .76, d)*ss(1.76, 1.731, z))
    C = mix(C, 'black', eye*ss(.755, .56, d))
    C = mix(C, 'white', eye*ss(.005, .002, np.hypot(x-.065, z-1.757)))
    # 下眼瞼の反射と、目頭に落ちる眉の影
    C = mix(C, 'light', .65*gate*bell(z-low+.009, .003))
    C = mix(C, 'black', gate*ss(.008, .003, z-top)*ss(-.008, -.002, z-top))
    w = np.interp(x, [.0, .014, .049, .07, .093, .117], [.002, .007, .011, .013, .01, .001])
    stroke = ss(.002, -.001, abs(z-brow)-w)*ss(.002, .01, x)*front
    C = mix(C, 'black', stroke)
    C = mix(C, [.24, .225, .236], .88*stroke*bell(z-brow-.005, .006))
    cheek = front*ss(1.726, 1.663, z)
    C = mix(C, 'warm', .51*cheek + .73*ss(.11, .122, x)*ss(-.213, -.185, y))
    C = mix(C, 'light', .44*bell(z-brow-.024, .012)*front*ss(.097, .069, x))
    return C


def beak(part, P, N, C):
    x, y, z = P.T
    if part == 'lower':
        C = mix(C, 'lip', .84*ss(-.06, .59, N[:, 2])+.44*ss(1.667, 1.682, z))
        return mix(C, 'warm', .41*ss(.023, .043, x))
    C = mix(C, 'lip', .58*ss(.2, .95, np.abs(N[:, 0]))+.32*ss(1.673, 1.63, z))
    C = mix(C, [1, .804, .74], .43*ss(-.334, -.432, y)*ss(1.652, 1.704, z))
    C = mix(C, 'white', .7*bell(x, .004)*ss(-.342, -.38, y))
    nostril = np.hypot((x-.015+.17*(z-1.732))/.0043, (z-1.732)/.0047)
    C = mix(C, 'lip', ss(1.62, .67, nostril)*ss(-.333, -.357, y))
    C = mix(C, 'black', ss(1., .6, nostril)*ss(-.333, -.357, y))
    slit = z - 1.687 + 18*(x-.058)**2
    edge = ss(.025, .052, x)*ss(-.322, -.369, y)
    C = mix(C, 'white', edge*.54*bell(slit-.007, .005))
    C = mix(C, 'lip', edge*ss(.008, .001, slit))
    return mix(C, 'black', edge*.85*bell(slit, .003))


def hair(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'crown':
        v = z - .013*(x/.08)**2
        C = mix(C, 'ink', .61*ss(1.96, 1.92, z))
        for h in (1.929, 1.948, 1.971):
            C = mix(C, 'ink', .93*bell(v-h, .004))
            C = mix(C, 'blue', .86*bell(v-h-.005, .003))
        return mix(C, 'silver', .74*bell(v-1.954, .003)*bell(np.cos(145*x), .46))
    if part == 'hair':
        a = np.arctan2(x, y+.163)
        line = 24*a + 13*z + 1.3*np.sin(5*a)
        shine = bell(z-1.86, .046)
    else:
        line = x*262 + 13*z + np.sin(68*x + 4*z)
        shine = .55*bell(z-1.575, .078) + .35*bell(z-1.512, .061)
    f = noise(P*[139, 141, 18])
    C = mix(C, 'black', .47*ss(.38, -.76, N[:, 2]) + .31*ss(.58, .85, f))
    C = mix(C, [.43, .41, .46], shine*(.21 + .45*f + .13*np.sin(line)))
    C = mix(C, [.61, .62, .64], (.09+.19*shine)*bell(np.sin(.5*line-.54), .28))
    return mix(C, 'black', (.74 if part == 'hair' else .47)*bell(np.sin(.5*line), .29))


def coat(P, N, C, noise):
    x, y, z = P.T
    nx, _, nz = N.T
    # 油を含んだ黒毛。筋肉の丸みに沿う光と、細長い毛の流れ。
    line = noise(P*[105, 103, 24])
    f = noise(P*[42, 45, 10])
    shine = bell(nx-.31, .33)*ss(.8, -.34, -nz)
    C = mix(C, 'furd', .73*ss(.31, -.67, nz)+.33*ss(.67, .389, z)+.23*ss(.56, .71, y))
    C = mix(C, [.322, .305, .32], (.7*shine + .22*ss(.1, .81, nz))*(.42+f*.37+line*.27))
    C = mix(C, 'furd', .38*ss(.632, .861, line)+.46*ss(.043, .002, x))
    C = mix(C, [.48, .45, .45], .121*ss(.43, .13, line))
    C = mix(C, 'black', .42*ss(.106, .085, z))
    hoof = ss(.101, .086, z - .014*(line-.5))
    H = mix(COL['hoof'], 'black', .62*ss(.024, .002, z) + .52*ss(.33, .95, abs(nx)))
    H = mix(H, [.65, .61, .60], .61*bell(nx-.26, .22)*ss(.0, .024, z))
    return mix(C, H, hoof)


def arms_paint(part, P, N, C):
    x, y, z = P.T
    C = mix(C, 'warm', .74*ss(.25, -.72, N[:, 2])+.31*ss(-.28, .72, N[:, 1]))
    C = mix(C, 'light', .46*ss(.2, .82, -N[:, 1])+.29*ss(.21, .74, N[:, 2]))
    if part == 'grip':
        # 右腕だけの墨の渦。外側まで連なる二本の流れを、返しのある曲線で結ぶ。
        r = x - np.interp(z, [1.12, 1.18, 1.3, 1.42], [.31, .297, .27, .235])
        u = np.arctan2(r, -(y+.156))*.062
        v = z-1.134
        band = np.sin(u*70 + 2.5*np.sin(43*v+u*16) + .7*np.sin(v*94-u*27))
        ink = ss(.33, .67, band)
        for a, b, s in ((-.016, .179, 1), (.029, .084, -1), (.098, .186, 1)):
            h, j = u-a, (v-b)*.78
            d = np.hypot(h, j)
            spiral = np.cos(243*d-2*s*np.arctan2(j, h) + .79*np.sin(114*h+23*j))
            ink = ink*(1-ss(.059, .049, d)) + ss(-.28, .27, spiral)*ss(.053, .044, d)
            ink = np.maximum(ink, ss(.006, .003, abs(d-.052)))
        ink = np.maximum(ink, .94*ss(.9, .995, np.sin(u*173+v*35+2.4*np.sin(v*51+u*43))))
        C = mix(C, [.09, .055, .051], .96*ink*ss(1.121, 1.139, z)*ss(1.464, 1.412, z))
        a, b, h = ((P-GRIP) @ rot(34) @ TILT).T
        ds = np.minimum.reduce([abs(h - level - .15*a) for level in (.025, -.003, -.031)])
        finger = ss(-.022, -.034, b)*ss(-.025, -.009, a)*ss(.007, .002, ds)*ss(.057, .043, abs(h))
    else:
        ds = np.minimum.reduce([abs(z-.55*(x-.08)-level) for level in (.964, .943, .921)])
        finger = ss(-.254, -.267, y)*ss(.133, .09, x)*ss(.006, .002, ds)*ss(1., .987, z)
    return mix(C, [.34, .134, .094], .92*finger)


def metal(N, shine):
    # 静かな青い反射と、磨き上げた銀白の照り返し。
    c = mix(COL['steel'], 'ink', .56*ss(.32, -.65, N[:, 2]))
    c = mix(c, 'blue', .46*ss(.21, .9, N[:, 2]) + .49*shine)
    return mix(c, 'silver', .62*shine**3)


def studs(C, x, y):
    d = np.hypot(x, y)
    C = mix(C, 'ink', ss(1.31, .89, d))
    C = mix(C, 'blue', .87*ss(.96, .68, d))
    return mix(C, 'white', .98*ss(.63, .16, np.hypot(x-.21, y-.37)))


def piping(C, dist):
    C = mix(C, 'ink', ss(.017, .011, dist))
    C = mix(C, 'blue', .78*bell(dist-.008, .004))
    return mix(C, 'silver', .88*bell(dist-.006, .0028))


def lame(C, u, v):
    # 竪に通した小札、横方向の重ね、段をまたぐ短い綴じ目。
    a, b = u % 1, v % 1
    C = mix(C, 'blue', .23*(1-b) + .13*np.sin(21*np.floor(u)+7*np.floor(v))**2)
    C = mix(C, 'ink', ss(.11, .038, np.minimum(a, 1-a))*.97)
    C = mix(C, 'silver', .46*bell(a-.15, .06))
    C = mix(C, 'ink', .98*ss(.084, .023, np.minimum(b, 1-b)))
    C = mix(C, 'silver', .47*bell(b-.089, .033))
    lace = np.hypot((a-.74)/.077, np.minimum(b, 1-b)/.112)
    C = mix(C, 'ink', ss(1.65, .84, lace))
    return mix(C, 'silver', .74*ss(.83, .18, lace))


def plate_paint(part, P, N, C):
    x, y, z = P.T
    if part == 'armor':
        theta = np.arctan2(x, -(y+.164))
        h = z - .042*(1-np.cos(theta)**4)
        a = metal(N, bell(abs(N[:, 0])-.43, .27)*(.38+.64*bell(z-1.398, .062)))
        a = lame(a, theta*14/np.pi, (h-1.206)/.068)
        a = mix(a, 'ink', .48*ss(1.446, 1.536, z))
        neck = piping(metal(N, .53*bell(x-.082, .026)), abs(z-1.637))
        a = mix(a, neck, ss(1.497, 1.508, h))
        a = mix(a, 'silver', .66*bell(h-1.508, .004))
        # 金具の上縁、紫紺の帯、額縁状の留め具
        belt = mix(COL['belt'], 'ink', .66*ss(.11, .17, x))
        rail = abs(z-1.164) - .034 - .016*ss(.074, .051, x)
        belt = mix(belt, 'rim', ss(-.006, 0, rail))
        belt = mix(belt, 'silver', .81*bell(rail-.003, .004))
        belt = mix(belt, 'ink', .71*bell(rail+.007, .004) + .58*bell(z-1.159, .005))
        rect = np.maximum(x-.051, abs(z-1.159)-.024)
        clasp = mix(COL['ink'], 'blue', .42*bell(z-1.16, .017))
        clasp = mix(clasp, 'silver', .86*bell(rect, .006))
        belt = mix(belt, clasp, ss(-.348, -.358, y)*ss(.072, .061, x)*ss(.04, .032, abs(z-1.159)))
        rear = ss(-.142, -.044, y)
        a = mix(a, belt, ss(1.235, 1.226, z)*ss(1.086, 1.101, z)*(1-rear))
        a = mix(a, 'ink', rear*ss(1.157, 1.142, z))
        a = mix(a, 'blue', rear*.82*bell(z-1.139, .006))
        red = ss(.11, .29, C[:, 0]-C[:, 2])
        return mix(a, C, red)
    if part.startswith('cuff'):
        e, d, a, b = cuff_frame(part == 'cuff_r')
        p = P-e
        t = p @ d / (d@d)
        w = np.arctan2(p@a, -(p@b))
        edge = np.minimum(abs(t-.29), abs(t-.966))
        c = metal(N, bell(np.sin(w+.21), .31))
        c = mix(c, 'ink', .89*ss(.13, .041, abs(np.sin(w))))
        c = mix(c, 'silver', .68*bell(np.sin(w)-.15, .078))
        c = studs(c, np.sin(abs(w)-.64)*6.4, (np.abs(t-.632)-.119)*26)
        c = mix(c, 'ink', ss(.087, .057, edge))
        c = mix(c, 'blue', .83*ss(.059, .022, edge))
        return mix(c, 'silver', .87*bell(edge-.026, .012))
    u, v, _ = param(part, P)
    if part == 'shoulder':
        f = np.minimum(v, 1-v)
        c = metal(N, .82*bell(u-.698+.81*f, .151))
        dist = np.minimum(np.minimum(u, 1-u)*.327, f*.325)
        a = (u - .147 + .4*f)*5.46
        c = mix(c, 'ink', .86*ss(.071, .015, abs(a%1-.5)))
        c = mix(c, 'silver', .63*bell(a%1-.592, .042))
        c = studs(c, ((a+.5)%1-.5)*6, (abs(f-.231)-.087)*34)
        return piping(c, dist)
    edge = np.minimum(v, 1-v)*.389
    dist = np.minimum(edge, (.17 if part == 'skirt' else .081) * (
        np.minimum(u, 1-u) if part == 'skirt' else 1-u))
    c = metal(N, .55*bell(u-.622, .29))
    c = lame(c, u*(3 if part == 'skirt' else 2), v*5)
    return piping(c, dist)


def paint_spear(P, N):
    a, b, s = ((P-GRIP) @ TILT).T
    s = np.where(s > 0, s/.948, s)
    ang = np.arctan2(a, -b)
    cord = (s*26 + abs(np.sin(ang))*.68 + .07*np.sin(ang*6)) % 1
    C = mix(COL['pole'], [.68, .124, .119], ss(-.055, .017, s))
    C = mix(C, 'wine', ss(.18, .04, np.minimum(cord, 1-cord))*ss(-.13, .012, s))
    C = mix(C, [.95, .52, .39], .59*bell(cord-.29, .12)*ss(-.07, .015, s))
    C = mix(C, [.7, .46, .44], .41*bell(np.sin(ang)-.49, .22))
    t, lo, hi, _ = EDGE.T
    l, h = np.interp(s, t, lo), np.interp(s, t, hi)
    v = (a-l)/(h-l)
    gold = mix(COL['bronze'], 'gold', .36 + .39*np.sin(a*90+s*21))
    gold = mix(gold, 'sun', .72*bell(np.sin(s*84 + ang*.64), .4)*ss(.798, .741, s))
    blade = ss(.724, .79, s)
    # 穂先の金象嵌と白い刃、根元の逆鉤
    wave = .43 + .187*np.sin((s-.72)*39) + .086*np.sin(88*s)
    line = np.minimum(abs(v-wave), abs(v-.20-.12*np.cos(s*49)))
    ring = abs(np.hypot((a+.007)/.023, (s-.961)/.025)-1)*.24
    line = np.minimum(np.minimum(line, ring), abs(v-.056))
    gold = mix(gold, 'bronze', blade*ss(.092, .035, line))
    gold = mix(gold, 'sun', blade*ss(.056, .019, line))
    gold = mix(gold, 'gold', blade*ss(.704, .76, v))
    gold = mix(gold, [.82, .77, .66], blade*ss(.74, .82, v))
    gold = mix(gold, 'white', blade*(.87*bell(v-.81, .043) + .66*bell(v-.97, .063)))
    gold = mix(gold, 'sun', .81*bell(np.sin(ang)-.57, .32)*ss(.769, .726, s))
    return mix(C, gold, np.maximum.reduce([ss(.615, .621, s), ss(-.783, -.8, s),
                                              ss(-.033, -.043, a)]))


def velvet(P, N, noise):
    u, v, side = param('cape', P)
    a = 2*u-1
    f = (v-.48)/.52
    crest = np.sin(f*np.pi*3.62)
    shadow = np.cos(2*np.pi*(v*5.3 + .16*np.cos(6*a)) - .8)
    relief = (1-ss(.387, .508, v))*shadow + ss(.387, .508, v)*crest
    shine = .18*N[:, 2] + .18*N[:, 1] + .22*relief*side
    c = mix(COL['wine'], 'red', ss(-.54, .12, shine))
    c = mix(c, 'scarlet', .75*ss(.095, .65, shine))
    c = mix(c, 'wine', .23*bell(f-.70, .23) + .22*ss(-.42, -.91, a))
    c = mix(c, [1, .168, .236], .56*bell(v-.488, .029) + .21*bell(v-.997, .017))
    # 半円を描く襞、横へ流れる裏地の光。裾へ向かって間隔を開ける。
    ridge = (v-.489)*4.4 + ss(.48, .83, v)*(.147*np.cos(a*9)+.04*np.sin(a*10))
    ridge += ss(.49, .33, v)*(.17*np.cos(8*a) + (v-.472)*2.6)
    wave = np.cos(2*np.pi*ridge)
    c = mix(c, 'wine', .57*ss(.32, -.93, wave))
    c = mix(c, 'scarlet', .28*ss(.44, 1, wave))
    c = mix(c, [.93, .085, .156], .42*bell(ridge%1-.048, .048)*ss(.16, .52, v))
    # 襟の下に重なる布の返し。影をえんじに沈めてから細い反射光を置く。
    inner = bell(a+.097, .416)*ss(.07, .21, v)*ss(.63, .49, v)
    pleat = np.cos(49*v+.94*np.cos(8*a+.8))
    c = mix(c, 'wine', .95*inner*ss(.4, -.95, pleat))
    c = mix(c, [1, .167, .227], .81*inner*ss(.03, .98, pleat))
    velour = noise(P*[95, 71, 144])
    return c*(.93+.106*velour[:, None])


def paint(part, P, N, C, noise):
    if part == 'horse':
        return coat(P, N, C, noise)
    if part == 'head':
        return visage(P, N, C)
    if part in ('hair', 'beard', 'crown'):
        return hair(part, P, N, C, noise)
    if part in ('beak', 'lower'):
        return beak(part, P, N, C)
    if part in ('free', 'grip'):
        return arms_paint(part, P, N, C)
    if part == 'spear':
        return paint_spear(P, N)
    if part == 'cape':
        return velvet(P, N, noise)
    return plate_paint(part, P, N, C)


def detail(part, HP, HN, Scales, noise):
    rough = {'cape': .91, 'horse': .79, 'spear': .44, 'head': .67, 'hair': .65,
             'grip': .69, 'free': .68, 'beard': .75, 'beak': .52, 'lower': .58}.get(part, .47)

    def texture(q):
        h = np.zeros(len(q))
        if part == 'horse':
            h = noise(q*[116, 112, 22])*.0016
        if part in ('hair', 'beard'):
            h = noise(q*[151, 151, 17])*.0013
        if part == 'armor':
            x, y, z = q.T
            a = np.arctan2(x, -(y+.164))
            v = z-.042*(1-np.cos(a)**4)
            h = -.0023*(bell(np.sin(a*14), .33)+bell(np.sin((v-1.206)*np.pi/.068), .24))
            h *= ss(1.222, 1.26, z)*ss(1.50, 1.47, v)
        return h, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return texture


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    d = abs(u*2-1)
    # 羽軸から斜めに並ぶ羽枝と、羽先へ向かう明るい縁。
    phase = v*26 - d*1.59 + .29*np.sin(13*v)
    barb = .5 + .5*np.sin(2*np.pi*phase)
    tone = (.86 if name == 'cover' else .70) if side == 'out' else .28
    c = mix(COL['deep'], 'teal', tone*(.37 + .33*v+.18*barb + .30*(u>.5)))
    c = mix(c, 'aqua', tone*(.54*ss(.58, 1., v)+.16*ss(.7, 1., d)))
    c = mix(c, 'deep', ss(.118, .011, d)*.97)
    c = mix(c, 'deep', ss(.068, .018, np.abs((phase/6.15)%1-.5))*ss(.52, .87, d)*.76)
    c = mix(c, 'aqua', .29*bell(d-.113, .044))
    if name == 'tuft':
        c = mix(c, 'deep', .83*ss(.73, .32, v))
        c = mix(c, 'aqua', .88*ss(.52, .98, v))
    if name in ('tuft', 'cover') and side == 'out':
        x, y, z = P.T
        row = (z + .68*abs(x-.012) - .973)*32
        root = ss(.942, .986, z)
        c = mix(c, 'deep', .94*root*ss(.51, .09, row%1))
        c = mix(c, 'aqua', .81*root*ss(.35, .86, row%1))
    return c, lambda q: noise(q*84)*.00081, np.full(len(P), .68)
