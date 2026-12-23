"""イルミネ。二重の笠、内側から光るベールと釣り鐘のドレス。"""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree

import human as H
from sculpt import Part, rot, smoothstep as ss

NAME = 'illumine'
MOTION = 'biped'
CRISP = True
EXTRA = {'glow': .76, 'dim': .37}
SHADE = (.81, .72, .87)
PALETTE = {
    'skin': (48, 31, 63), 'dark': (26, 14, 40), 'plum': (79, 47, 98),
    'silk': (60, 37, 76), 'lining': (96, 70, 198), 'edge': (255, 125, 232),
    'iris': (131, 64, 197), 'orchid': (202, 54, 201), 'rose': (255, 88, 180),
    'peach': (255, 129, 95), 'cream': (255, 223, 142), 'light': (255, 252, 227),
    'eye': (255, 86, 181), 'gold': (255, 198, 99),
}

# 共通の二足モーション。細い肩、内を向く足先に関節を合わせる。
BONES = {
    'hips': (None, (0, .02, .82), (0, .02, .98)),
    'spine': ('hips', (0, .02, .98), (0, .02, 1.18)),
    'chest': ('spine', (0, .02, 1.18), (0, .02, 1.32)),
    'neck': ('chest', (0, .02, 1.33), (0, -.005, 1.395)),
    'head': ('neck', (0, -.005, 1.395), (0, -.01, 1.73)),
    'thighL': ('hips', (.087, .02, .805), (.077, -.01, .51)),
    'shinL': ('thighL', (.077, -.01, .51), (.037, .025, .104)),
    'footL': ('shinL', (.037, .025, .104), (.026, -.04, .018)),
    'clavL': ('chest', (.026, .02, 1.326), (.075, .02, 1.31)),
    'armL': ('clavL', (.075, .02, 1.31), (.178, .02, 1.161)),
    'foreL': ('armL', (.178, .02, 1.161), (.42, .044, 1.03)),
    'handL': ('foreL', (.42, .044, 1.03), (.497, .08, .992)),
    'skirtL': ('hips', (.085, .02, 1.125), (.43, .06, .54)),
    'ear1L': ('head', (.127, -.064, 1.753), (.143, -.064, 1.87)),
    'ear2L': ('ear1L', (.143, -.064, 1.87), (.202, -.053, 2.02)),
    'hair1L': ('head', (.417, .155, 1.185), (.526, .234, .83)),
    'hair2L': ('hair1L', (.526, .234, .83), (.62, .16, .32)),
}
BONE_R = {**H.BONE_R, 'hips': .16, 'spine': .088, 'skirt': .24,
          'chest': .084, 'clav': .052, 'arm': .045, 'fore': .05}
TEXEL = {'head': 2.6, 'body': 1.45, 'hood': 1.04, 'veil': 1.08, 'dress': 1.05,
         'legs': .76, 'arms': .76, 'ears': 1.4, 'ribbon': 1.02, 'curl': 1.3}

PI = np.pi


def curve(rows, count):
    """各断面の位置と半径を一緒に補間する。"""
    return CubicSpline(np.arange(len(rows)), rows, bc_type='natural')(
        np.linspace(0, len(rows) - 1, count))


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-10)


def quads(grid):
    a, b = grid[:-1, :-1].ravel(), grid[1:, :-1].ravel()
    c, d = grid[1:, 1:].ravel(), grid[:-1, 1:].ravel()
    return np.vstack((np.c_[a, b, c], np.c_[a, c, d]))


class Fabric(Part):
    """曲面を法線に沿って表裏に分け、開いた裾を縫い合わせる。
    前の開きと後ろの長さを独立に決められ、見上げても裏地が続く。
    """
    def __init__(self, name, grid, tris, bones, *, opening=False, loop=False,
                 thickness=.016, trim=.012):
        super().__init__(name, voxel=.001, tris=tris)
        self.bones = bones
        self.grid = grid
        self.opening, self.loop = opening, loop
        self.thickness, self.trim = thickness, trim

    def mesh(self, half=True):
        g = self.grid
        du, dv = np.gradient(g, axis=(0, 1))
        if self.loop:
            dv = np.roll(g, -1, axis=1) - np.roll(g, 1, axis=1)
        n = unit(np.cross(du, dv))
        if not self.loop:
            n[:, -1, 0] = 0
            if not self.opening:
                n[:, 0, 0] = 0
        outer = (g + n * (self.thickness / 2)).reshape(-1, 3)
        inner = (g - n * (self.thickness / 2)).reshape(-1, 3)
        count = len(outer)
        ids = np.arange(count).reshape(g.shape[:2])
        if self.loop:
            ids = np.c_[ids, ids[:, 0]]
        faces = quads(ids)
        edges = [ids[-1]]
        if self.name != 'hood':
            edges.append(ids[0, ::-1])
        if self.opening:
            edges.append(ids[:, 0])
        side = np.concatenate([quads(np.array([e, e + count])) for e in edges])
        verts = np.vstack([outer, inner])
        if self.name == 'hood':
            # 天頂だけは扇形で閉じ、中心に細長い面が集中するのを防ぐ。
            verts = np.vstack([verts, [[0, .015, 1.806], [0, .015, 1.79]]])
            row = ids[0]
            top = np.c_[row[:-1], row[1:], np.full(len(row) - 1, count * 2)]
            side = np.vstack([side, top, top[:, ::-1] + [1, count, count]])
        # 急カーブでも縁の幅が途切れないよう、輪郭上の距離を細かく測る。
        rim = np.r_[ids[:-1, 0], ids[-1]] if self.opening else ids[-1]
        line = g.reshape(-1, 3)[rim]
        length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        arc = np.linspace(0, length[-1], int(length[-1] / .001) + 2)
        self.rim = cKDTree(np.stack([np.interp(arc, length, ax) for ax in line.T], axis=1))
        self.surface = cKDTree(verts)
        return verts, np.vstack([faces, faces[:, ::-1] + count, side])

    def material_weights(self, P, names):
        index = self.surface.query(P)[1]
        count = self.grid.size // 3
        inner = ((index >= count) & (index < 2 * count)) | (index == 2 * count + 1)
        d = self.rim.query(P)[0]
        piping = ss(self.trim + .002, self.trim - .002, d)
        w = np.zeros((len(P), len(names)))
        w[:, names.index('silk')] = (1 - piping) * ~inner
        w[:, names.index('lining')] = (1 - piping) * inner
        w[:, names.index('edge')] = piping
        return w


def dress():
    # 前中心は小さなアーチ。両脇を広げ、後ろの花弁は膝の下に落とす。
    a = np.linspace(0, PI, 161)[None, :]
    u = np.linspace(0, 1, 119)[:, None]
    hem = PchipInterpolator(
        [0, .10, .165, .203, .27, .58, .88, 1.13, 1.36, 1.58, 1.98, 2.53, PI],
        [.943, .936, .914, .87, .857, .854, .839, .804, .731, .64, .508, .407, .368])(a)
    back = ss(1.25, 2.2, a)
    hem += back * (.029 * (1 - np.cos(10 * a)) - .011)
    z = 1.196 + u * (hem - 1.196)
    r = PchipInterpolator(
        [.33, .42, .55, .63, .74, .90, 1.03, 1.119, 1.17, 1.196],
        [.398, .467, .557, .582, .56, .444, .273, .122, .074, .059])(z)
    fold = (.009 + .022 * back) * np.cos(10 * a) - .004 * np.cos(20 * a)
    r += ss(1.12, .6, z) * fold
    # 脇から背中にかけて腰に沿わせ、ベル袖との間にすき間を残す。
    r -= .033 * ss(.68, 1.55, a) * ss(2.69, 1.94, a) * ss(.778, .972, z) * ss(1.175, 1.009, z)
    # 背面のふくらみは簡略化後にも表裏が重ならない厚さを確保する。
    thickness = .018 + .014 * back * np.sin(PI * u) ** 2
    return Fabric('dress', np.stack([r * np.sin(a), .02 - r * .84 * np.cos(a), z], -1),
                  1780, ['hips', 'spine', 'skirt'], thickness=thickness[..., None], trim=.014)


def hood():
    # 丸い天頂から頭の両脇へ。上の笠は顔の上で浅く持ち上がる。
    a = np.linspace(0, PI, 211)[None, :]
    u = np.linspace(0, 1, 73)[7:, None]
    end = PchipInterpolator(
        [0, .32, .68, .92, 1.10, 1.24, 1.45, 1.68, 2., 2.54, PI],
        [1.71, 1.717, 1.675, 1.613, 1.56, 1.541, 1.458, 1.437, 1.48, 1.54, 1.555])(a)
    end -= .013 * ss(1.49, 2.22, a) * np.cos(8 * a)
    pitch = u * np.arccos((end - 1.432) / .366)
    r = .391 * np.sin(pitch) + .003 + u ** 2 * (.013 * np.cos(8 * a) - .004 * np.cos(16 * a))
    # 笠の両端が内側へ返り、正面からも淡い桃色の裏がのぞく。
    lip = ss(1.41, 1.91, a) * ss(2.61, 1.985, a) * u ** 4
    r += .034 * ss(1.57, 2.15, a) * u ** 5 - .011 * lip
    z = 1.432 + .366 * np.cos(pitch) - .089 * lip
    return Fabric('hood', np.stack([r * np.sin(a), .015 - .827 * r * np.cos(a), z], -1),
                  1030, ['head'], thickness=.016, trim=.011)


def veil():
    # 前開きの左右の縁は頬に沿ってから S 字に返す。背中は笠の下からひと続き。
    edge = curve([(.091, -.164, 1.723, .18), (.122, -.169, 1.635, .24),
                  (.132, -.146, 1.543, .293), (.15, -.132, 1.457, .323),
                  (.227, -.114, 1.402, .35), (.288, -.082, 1.353, .362),
                  (.285, -.069, 1.323, .377), (.246, -.057, 1.296, .391),
                  (.26, -.046, 1.266, .409), (.326, -.034, 1.245, .431),
                  (.411, -.003, 1.22, .448), (.455, .075, 1.185, .455)], 122)
    x0, y0, z0, radius = (col[:, None] for col in edge.T)
    u = np.linspace(0, 1, len(edge))[:, None]
    v = np.linspace(0, 1, 161)[None, :]
    a0 = np.arctan2(x0, (.055 - y0) / .82)
    a = a0 + (PI - a0) * v
    w = (1 - v) ** 2.55
    radius = radius - .026 * np.sin(PI * u) ** 2 * ss(.15, .61, v)
    r = radius + (.014 * np.cos(8 * a) - .004 * np.cos(16 * a)) * u * (1 - w)
    x = r * np.sin(a) + (x0 - radius * np.sin(a0)) * w
    y = .055 - .82 * r * np.cos(a) + (y0 - .055 + .82 * radius * np.cos(a0)) * w
    y -= ss(.1, .42, y) * (.12 - .073 * u)
    hem = 1.077 + .207 * ss(2.53, 3.048, a) - .008 * np.cos(8 * a)
    z = w * z0 + (1 - w) * (1.72 * (1 - u) + hem * u)
    return Fabric('veil', np.stack([x, y, z], -1), 1190, ['head'],
                  opening=True, thickness=.016, trim=.014)


def sleeves():
    # 袖口を腕の軸に対して傾ける。内側は小さな花弁状のひだ。
    x, y, z, radius = (t[:, None] for t in curve([
        (.17, .02, 1.166, .021), (.255, .02, 1.121, .03),
        (.356, .029, 1.063, .066), (.451, .051, 1.022, .105),
        (.502, .078, .993, .12)], 64).T)
    a = np.linspace(0, 2 * PI, 128, endpoint=False)[None, :]
    u = np.linspace(0, 1, len(x))[:, None]
    r = radius * (1 + .105 * np.cos(6 * a) * u ** 2)
    curl = .016 * np.cos(6 * a) * u ** 3
    # 手首から先だけを後方へ返し、後ろ姿でも紫の裏地が見えるようにする。
    tilt = .44 + .35 * ss(.55, 1., u)
    ca, sa = np.cos(tilt), np.sin(tilt)
    g = np.stack([x + .17 * r * np.cos(a) - .985 * sa * r * np.sin(a) + .985 * ca * curl,
                  y + ca * r * np.sin(a) + sa * curl,
                  z + .985 * r * np.cos(a) + .17 * sa * r * np.sin(a) - .17 * ca * curl], -1)
    return Fabric('sleeve', g, 680, ['fore'], loop=True, thickness=.013, trim=.011)


class Sweep(Part):
    """断面を回しながら引く細い飾り。先端も閉じる。"""
    def __init__(self, name, grid, tris, bones, only=False):
        super().__init__(name, voxel=.0005, tris=tris, only=only)
        self.bones, self.grid = bones, grid

    def mesh(self, half=True):
        g = self.grid
        ids = np.arange(g.size // 3).reshape(g.shape[:2])
        ids = np.c_[ids, ids[:, 0]]
        faces = quads(ids)
        tip = g.size // 3
        caps = []
        for i, row in enumerate((ids[0], ids[-1, ::-1])):
            caps.append(np.c_[row[:-1], row[1:], np.full(len(row)-1, tip+i)])
        return np.vstack([g.reshape(-1, 3), g[[0, -1]].mean(axis=1)]), np.vstack([faces, *caps])


RIBBON = [
    # x, 奥行き, 高さ, 半幅, ひねり
    (.408, .155, 1.19, .014, -.16), (.471, .23, 1.137, .037, .14),
    (.542, .303, 1.038, .046, .39), (.504, .318, .955, .043, .75),
    (.555, .268, .846, .081, .32), (.541, .255, .764, .055, -.29),
    (.65, .248, .651, .081, -.24), (.608, .221, .585, .069, .21),
    (.529, .152, .512, .056, .61), (.612, .119, .44, .057, .21),
    (.655, .105, .382, .041, -.25), (.586, .124, .328, .032, -.49),
    (.504, .148, .301, .019, .14), (.484, .161, .267, .009, .31),
    (.503, .164, .248, .001, .55),
]


def ribbon():
    x, y, z, w, twist = (v[:, None] for v in curve(RIBBON, 240).T)
    a = np.linspace(0, 2 * PI, 41, endpoint=False)[None, :]
    s, t = w * np.cos(a), w * .48 * np.sin(a)
    g = np.stack([x + s * np.cos(twist) - t * np.sin(twist),
                  y + s * np.sin(twist) + t * np.cos(twist), z + s * .14], -1)
    return Sweep('ribbon', g, 878, ['hair1', 'hair2'])


def curl():
    # 額から片側だけに下りる金の縁飾り。先を小さく巻き込む。
    line = curve([(-.032, -.19, 1.674, .004), (.002, -.185, 1.699, .006),
                  (.053, -.182, 1.697, .006), (.1, -.178, 1.669, .006),
                  (.124, -.177, 1.628, .006), (.131, -.158, 1.557, .005)], 61)
    spiral = curve([(-.068, -.185, 1.668, .003), (-.095, -.181, 1.659, .006),
                    (-.121, -.179, 1.635, .006), (-.132, -.174, 1.612, .006),
                    (-.126, -.174, 1.594, .007), (-.103, -.177, 1.587, .008),
                    (-.093, -.181, 1.603, .0095), (-.101, -.18, 1.619, .009),
                    (-.116, -.179, 1.617, .006), (-.121, -.178, 1.607, .003)], 78)
    hook = curve([(-.128, -.17, 1.595, .005), (-.155, -.166, 1.61, .0065),
                  (-.174, -.158, 1.643, .007), (-.171, -.165, 1.672, .005),
                  (-.151, -.177, 1.691, .002)], 42)
    for track, tris in [(line, 114), (spiral, 186), (hook, 86)]:
        p = track[:, :3]
        d = unit(np.gradient(p, axis=0))
        s = unit(np.cross(d, [0, 1, 0]))
        t = np.cross(s, d)
        a = np.linspace(0, 2 * PI, 20, endpoint=False)[None, :, None]
        g = p[:, None] + track[:, None, 3:] * (s[:, None] * np.cos(a) + t[:, None] * np.sin(a))
        yield Sweep('curl', g, tris, ['head'], only=True)


def parts():
    b = Part('body', voxel=.004, tris=400)
    b.bones = ['hips', 'spine', 'chest', 'clav', 'neck']
    H.stack(b, [(1.414, .027, .024, -.012), (1.37, .029, .029, .0),
                (1.336, .080, .05, .012), (1.296, .089, .064, .012),
                (1.241, .075, .057, .013), (1.18, .055, .049, .014),
                (1.126, .074, .066, .016), (1.07, .092, .076, .018),
                (1., .108, .089, .019), (.935, .12, .097, .02),
                (.875, .125, .105, .02), (.779, .118, .104, .02)], n=41, k=.018)
    b.ball((0, .02, .796), (.162, .103, .129), k=.019)
    # 足先が互いに近いので、反対側の足首の影響を受けないよう片脚ずつ作る。
    legs = []
    for side in (True, 'R'):
        leg = Part('legs', voxel=.005, tris=380, only=side)
        leg.bones = ['hips', 'thigh', 'shin', 'foot']
        leg.chain([(.083, .02, .81, .09), (.097, .012, .704, .092),
                   (.08, -.007, .526, .048), (.077, -.008, .486, .045),
                   (.087, .002, .398, .049), (.083, .014, .313, .044),
                   (.058, .024, .196, .029), (.037, .022, .101, .021),
                   (.03, -.001, .049, .022), (.025, -.033, .024, .018)], k=.012)
        legs.append(leg)
    arms = Part('arms', voxel=.0045, tris=386)
    arms.bones = ['chest', 'clav', 'arm', 'fore', 'hand']
    arms.chain([(.052, .016, 1.313, .032), (.081, .02, 1.301, .028),
                (.132, .021, 1.221, .019), (.178, .02, 1.161, .021),
                (.255, .02, 1.121, .022), (.356, .029, 1.063, .017),
                (.401, .039, 1.042, .02)], k=.009, mirror=True)

    head = Part('head', voxel=.0032, tris=360, bone='head')
    head.ball((0, -.043, 1.561), (.15, .154, .165), k=.012)
    head.ball((0, -.085, 1.632), (.151, .113, .116), k=.032)
    head.ball((0, -.067, 1.471), (.129, .121, .084), k=.062)

    ears = Part('ears', voxel=.0038, tris=424)
    ears.bones = ['ear1', 'ear2']
    ears.chain([(.123, -.064, 1.761, .052), (.142, -.067, 1.836, .071),
                (.159, -.062, 1.898, .055), (.184, -.053, 1.979, .019),
                (.204, -.055, 2.026, .002)], n=8, k=.008, mirror=True)
    beads = Part('beads', voxel=.0035, tris=288, bone='ear1')
    for x, y, z, r in [(.082, -.12, 1.77, .017), (.119, -.131, 1.77, .02),
                        (.151, -.125, 1.761, .016), (.105, -.147, 1.744, .015),
                        (.134, -.146, 1.741, .014)]:
        beads.ball((x, y, z), (r, .8 * r, 1.11 * r), rot(0, -25, 0), k=.001, mirror=True)
    return [b, *legs, arms, head, ears, beads, hood(), veil(), dress(), sleeves(), ribbon(), *curl()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


COL, mix = H.mixer(PALETTE)
CLOTH = ('hood', 'veil', 'dress', 'sleeve')
# 曲面上の表布・裏地・縁取りの塗り分け
SILK_MIX = np.linalg.inv(np.stack([COL[k] for k in ('silk', 'lining', 'edge')]))


def tint(name, count):
    return np.broadcast_to(COL[name], (count, 3))


def jewel(c, x, z, xc, zc, width, height, slope, front, eye=False):
    """光をためた楕円。瞳だけ内下側を尖らせ、細い白桃色の縁を入れる。"""
    u, v = (x - xc) / width, (z - zc - slope * (x - xc)) / height
    if eye:
        u = u + .17 * (v ** 2 - .32)
        v = v * (1 + .135 * u ** 2)
    r = np.hypot(u, v)
    c = mix(c, COL['dark'] * .38, front * ss(1.19, 1.065, r))
    p = mix(COL['eye'], np.array([1., .69, .925]), .78 * ss(-.08, 1., v + .18 * u))
    p = mix(p, np.array([1., .925, .986]), .87 * ss(.83, 1., r))
    return mix(c, p, front * ss(1.035, .965, r))


def fabric_paint(part, P, N, C, noise):
    x, y, z = P.T
    a = np.arctan2(x, (.02 - y) / .84)
    back = ss(.02, .26, y)
    cloth, lining, piping = (C @ SILK_MIX).T
    # 布の縦ひだと天頂にかかる淡い反射。細かい光沢は付けない。
    waves = 10 if part == 'dress' else 8
    flute = np.cos(waves * a + .38 * np.sin(5 * z))
    if part == 'sleeve':
        flute = np.cos(6 * np.arctan2(y, .59*(x-.405) + .81*(z-.93)))
    tone = .31 + .21 * flute + .22 * N[:, 2] + .1 * noise(P * [11, 11, 4])
    outer = mix(COL['skin'] * .8, COL['plum'], tone)
    outer = mix(outer, COL['dark'], .44 * ss(-.69, -.97, flute))
    light = .64 * ss(-.16, .97, N[:, 2]) + .36 * ss(.54, 1.08, z)
    outer = mix(outer, np.array([.46, .37, .52]), .57 * back * light)
    outer = mix(outer, np.array([.58, .445, .625]),
                .25 * back * ss(.52, 1., flute) * ss(-.21, .8, N[:, 2]))
    trim = tint('edge', len(P))
    g = noise(P * [10, 10, 12])
    if part == 'dress':
        t = z + .119 * (g - .5) + .035 * np.cos(11 * a)
        inner = mix(COL['orchid'], COL['iris'], ss(.388, .523, t))
        inner = mix(inner, COL['lining'], .72 * ss(.47, .62, t))
        inner = mix(inner, COL['rose'], ss(.514, .712, t - .246 * x))
        inner = mix(inner, np.array([1., .688, .701]), ss(.562, .737, t - .232 * x))
        trim = mix(trim, COL['plum'], .69 * back)
        outer = jewel(outer, x, z, .106, 1.086, .036, .019, -.452, ss(-.03, -.08, y))
    elif part == 'veil':
        t = z - .166 * x + .061 * (g - .5)
        inner = mix(COL['orchid'], COL['lining'], ss(1.029, 1.127, t))
        inner = mix(inner, COL['rose'], ss(1.175, 1.347, t))
        inner = mix(inner, COL['cream'], ss(1.231, 1.363, t))
        trim = mix(trim, COL['gold'], ss(1.38, 1.51, z))
        trim = mix(trim, COL['skin'], ss(1.607, 1.656, z))
        trim = mix(trim, COL['plum'], .58 * back)
    elif part == 'hood':
        outer = mix(outer, np.array([.405, .277, .374]), .68 * ss(1.662, 1.79, z))
        inner = mix(COL['iris'], COL['edge'], ss(1.345, 1.575, z + .072 * g))
        trim = mix(trim, COL['skin'], .9 * ss(1.53, 1.646, z) + .67 * back)
    else:
        inner = mix(COL['iris'], np.array([.711, .45, 1]), .71 * g + .29 * ss(.91, 1., z))
    # 裏地に点在する少数の星粒。
    sparkle = ss(.832, .914, noise(P * 56)) * ss(.44, .715, g)
    inner = mix(inner, COL['light'], sparkle)
    return outer * cloth[:, None] + inner * lining[:, None] + trim * piping[:, None]


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part in CLOTH:
        return fabric_paint(part, P, N, C, noise)
    if part == 'head':
        C = mix(COL['skin'], COL['silk'], .55 * ss(1.395, 1.49, z))
        return jewel(C, x, z, .078, 1.509, .039, .039, .33, ss(-.101, -.134, y), True)
    if part == 'body':
        C = mix(COL['dark'], COL['skin'], .58 * ss(1.18, 1.315, z))
        for xc, zc, w, h in [(.047, 1.305, .014, .0105), (.041, 1.249, .0115, .0095)]:
            C = jewel(C, x, z, xc, zc, w, h, .36, ss(.0, -.016, y))
        return C
    if part == 'arms':
        return mix(COL['dark'], COL['silk'], .54 + .22 * N[:, 2])
    if part == 'legs':
        return mix(COL['dark'], COL['skin'], .42 + .58 * ss(.49, .539, z) + .1 * N[:, 2])
    if part == 'ears':
        t = z - .16 * (x - .13)
        C = mix(COL['rose'], COL['peach'], ss(1.774, 1.881, t))
        C = mix(C, COL['cream'], ss(1.81, 1.94, t))
        C = mix(C, COL['light'], .94 * ss(1.96, 2.03, t))
        spot = np.hypot((x - .134 - .43 * (z - 1.917)) / .017, (z - 1.917) / .027)
        return mix(C, COL['light'], ss(1.26, .72, spot) * ss(-.05, -.09, y))
    if part == 'beads':
        return mix(COL['orchid'] * .67, np.array([1., .557, .829]), ss(-.77, .38, N[:, 2]))
    if part == 'ribbon':
        C = mix(COL['rose'], COL['peach'], ss(1.056, .799, z))
        C = mix(C, COL['cream'], ss(.865, .536, z))
        C = mix(C, COL['light'], ss(.65, .29, z))
        axis = np.array(RIBBON)[::-1]
        u = (x - np.interp(z, axis[:, 2], axis[:, 0])) / np.interp(z, axis[:, 2], axis[:, 3])
        w = .69 * ss(.77, .33, np.abs(u + .04 + .22 * np.sin(z * 25)))
        C = mix(C, COL['peach'], .36 * ss(.48, .85, np.abs(u)) * ss(.39, .7, z))
        return mix(C, COL['light'], w * ss(1.37, .535, z))
    if part == 'curl':
        C = mix(COL['gold'], COL['light'], .74 * ss(-.61, .85, N[:, 2]))
        return mix(C, COL['edge'], ss(-.156, -.175, x) * ss(1.602, 1.698, z))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        zero = np.zeros(len(q))
        rough = .68 if part in ('beads', 'curl', 'ears') else .89
        return zero, 1 + zero, .5 + zero, rough + zero
    return f
