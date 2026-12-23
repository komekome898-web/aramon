"""ウンディーネ。青い髪、水でできた腕と尾、白い打ち合わせの衣。"""
import numpy as np
from scipy.spatial import cKDTree

from sculpt import Part, Blade, spline, smoothstep as ss
import human as H


NAME = 'aqua'
MOTION = 'mermaid'
CRISP = True
EXTRA = {'glow': .78, 'dim': .36, 'bound': 1.55}
SHADE = (.76, .84, 1.)
PALETTE = {
    'skin': (117, 211, 255), 'ear': (134, 211, 255), 'arm': (52, 158, 255),
    'hair': (0, 82, 255), 'deep': (0, 47, 211), 'shine': (95, 187, 255),
    'tail': (5, 91, 255), 'line': (83, 184, 255), 'fin': (31, 79, 255),
    'white': (248, 248, 255), 'fold': (96, 159, 246), 'water': (94, 182, 255)
}
COL, mix = H.mixer(PALETTE)
TEXEL = {'head': 3.50, 'ear': 1.5, 'arm': 1.22, 'wrap': 1.55, 'tail': 1.34,
         'hair': 1.05, 'mane': .90, 'water': .92, 'bubble': 1.05, 'fin': 1.2}

# 肩から指先までは立ち姿で腕が外へ開く分を見込む。
BONES = {
    'hips': (None, (0, .02, .94), (0, .02, 1.03)),
    'spine': ('hips', (0, .02, 1.04), (0, .02, 1.19)),
    'chest': ('spine', (0, .02, 1.19), (0, .015, 1.36)),
    'neck': ('chest', (0, .01, 1.39), (0, 0, 1.47)),
    'head': ('neck', (0, 0, 1.475), (0, 0, 1.80)),
    'clavL': ('chest', (.035, .015, 1.375), (.099, .015, 1.342)),
    'armL': ('clavL', (.105, .015, 1.34), (.145, .018, 1.132)),
    'foreL': ('armL', (.145, .018, 1.132), (.169, .043, .964)),
    'handL': ('foreL', (.169, .043, .964), (.171, .044, .885)),
    # 前傾中も髪は背筋に沿って流す。つむじ側だけ head にも重みを渡す。
    'hair1': ('chest', (0, .15, 1.54), (0, .268, 1.085)),
    'hair2': ('hair1', (0, .268, 1.085), (-.07, .36, .55)),
    'tail1': ('hips', (0, .02, .936), (.012, .017, .698)),
    'tail2': ('tail1', (.012, .017, .698), (.078, .03, .47)),
    'tail3': ('tail2', (.078, .03, .47), (.193, .068, .29)),
    'tail4': ('tail3', (.193, .068, .29), (.407, .15, .178)),
    'orbit': ('hips', (0, .02, .84), (0, .02, 1.04))
}
BONE_R = {**H.BONE_R, 'hair1': .185, 'hair2': .185, 'tail1': .165, 'tail2': .145,
          'tail3': .122, 'tail4': .118, 'orbit': .1, 'arm': .065, 'fore': .064,
          'hand': .065, 'clav': .058, 'hips': .16}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def rgb(*c):
    return np.array(c) / 255.


def sweep_frame(curve, back):
    """曲線に垂直な断面の長軸と短軸。"""
    tangent = unit(np.gradient(curve, axis=0))
    wide = unit(np.cross(tangent, back))
    return wide, np.cross(wide, tangent)


class Flow(Part):
    """丸い断面を連ねる。急に曲がる尾・毛束・水流も断面の厚みを保つ。"""
    def __init__(self, name, tris, bones):
        super().__init__(name, tris=tris, only=True)
        self.bones = bones
        self.sections = []

    def tube(self, rows, back=(0, 1, 0), n=13, sides=32):
        path = spline(rows, n)
        mid = path[:, :3]
        w, h = sweep_frame(mid, back)
        self.ellipse(mid, w * path[:, 3:4], h * path[:, 4:5], sides)

    def ellipse(self, mid, wide, thick, sides):
        a = np.arange(sides) * (2 * np.pi / sides)
        rings = (mid[:, None] + np.cos(a)[:, None] * wide[:, None]
                 + np.sin(a)[:, None] * thick[:, None])
        self.sections.append(rings)

    def material_weights(self, P, names):
        material = {'mane': 'hair', 'wrap': 'white'}.get(self.name, self.name)
        return np.broadcast_to(np.array([k == material for k in names], float), (len(P), len(names)))

    def mesh(self, half=False):
        verts, faces, offset = [], [], 0
        for rings in self.sections:
            rows, cols = rings.shape[:2]
            ids = np.arange(rows * cols).reshape(rows, cols)
            a, b = ids[:-1].ravel(), ids[1:].ravel()
            c, d = np.roll(ids[1:], -1, 1).ravel(), np.roll(ids[:-1], -1, 1).ravel()
            t = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
            caps = [rings[0].mean(0), rings[-1].mean(0)]
            i, j = ids[0], ids[-1]
            t = np.r_[t, np.c_[i, np.roll(i, -1), i * 0 + ids.size],
                      np.c_[np.roll(j, -1), j, j * 0 + ids.size + 1]]
            verts.append(np.vstack([rings.reshape(-1, 3), caps]))
            faces.append(t + offset)
            offset += len(verts[-1])
        return np.vstack(verts), np.vstack(faces)


TAIL = [
    (0, .020, 1.105, .098, .082), (0, .018, 1.014, .152, .128),
    (0, .015, .905, .189, .155), (.004, .014, .786, .188, .158),
    (.016, .016, .660, .182, .151), (.052, .022, .528, .170, .137),
    (.110, .036, .411, .149, .115), (.188, .065, .320, .120, .090),
    (.277, .101, .249, .088, .065), (.372, .145, .195, .063, .044),
    (.435, .174, .164, .045, .028), (.491, .201, .154, .005, .004)
]


def fish():
    tail = Flow('tail', 885, ['spine', 'hips', 'tail1', 'tail2', 'tail3', 'tail4'])
    tail.tube(TAIL, n=18, sides=128)
    # 分かれ目は尾柄に埋め、ひれの先ほど反らせる。
    fin = Flow('fin', 400, ['tail4'])
    fin.tube([(.356, .137, .210, .039, .021), (.421, .174, .206, .063, .032),
              (.509, .211, .204, .064, .025), (.595, .250, .195, .032, .015),
              (.702, .29, .167, .002, .002)], back=(-.3, 1, -.2))
    fin.tube([(.367, .125, .194, .040, .022), (.407, .155, .117, .076, .031),
              (.428, .179, .033, .060, .023), (.437, .19, -.046, .026, .012),
              (.465, .215, -.100, .002, .002)], back=(-.3, 1, -.2))
    return tail, fin


def ribbon(part, points, normal, mat, mirror=True, k=.006):
    q = spline(points, 8)
    for a, b in zip(q, q[1:]):
        part.add(Blade(a[:3], b[:3], a[3], b[3], a[4], b[4], normal),
                 k=k, mat=mat, mirror=mirror)


def portrait():
    head = Part('head', voxel=.0025, tris=760, bone='head')
    head.ball((0, -.017, 1.653), (.169, .178, .167))
    head.ball((0, -.078, 1.579), (.139, .122, .102), k=.054)
    head.ball((0, -.113, 1.512), (.074, .066, .034), k=.043)
    head.ball((0, -.197, 1.566), (.006, .008, .007), k=.009)

    ear = Part('ear', voxel=.0036, tris=215, bone='head')
    ribbon(ear, [(.145, -.033, 1.574, .025, .026), (.200, -.028, 1.591, .044, .020),
                 (.232, -.020, 1.606, .028, .014), (.275, -.008, 1.616, .005, .004)],
           (0, 1, 0), 'ear', k=.004)

    hair = Part('hair', voxel=.0042, tris=1410, bone='head', only=True)
    hair.ball((0, .010, 1.668), (.210, .223, .204), mat='hair')
    hair.ball((0, -.224, 1.531), (.144, .185, .220), mat='hair', cut=True, k=.008)
    # 分け目から額へ落ちる大小の房。中央は狭く、眉の上は空ける。
    ribbon(hair, [(.019, -.088, 1.842, .024, .012), (.040, -.157, 1.777, .040, .017),
                  (.046, -.193, 1.725, .023, .015), (.033, -.211, 1.661, .002, .004)],
           (.20, -1, .32), 'hair')
    ribbon(hair, [(.056, -.072, 1.837, .030, .015), (.085, -.142, 1.773, .046, .019),
                  (.098, -.174, 1.706, .021, .018), (.104, -.179, 1.642, .003, .003)],
           (.51, -1, .3), 'hair')
    ribbon(hair, [(.102, -.056, 1.820, .035, .017), (.140, -.118, 1.743, .052, .029),
                  (.159, -.132, 1.639, .051, .027), (.151, -.108, 1.548, .035, .022),
                  (.130, -.061, 1.453, .003, .004)], (.84, -1, 0), 'hair')
    ribbon(hair, [(.151, -.022, 1.788, .042, .019), (.180, -.065, 1.704, .050, .025),
                  (.186, -.070, 1.592, .045, .023), (.154, -.077, 1.506, .003, .004)],
           (1, -.34, .08), 'hair')
    return head, ear, hair


def long_hair():
    hair = Flow('mane', 1490, ['head', 'hair1', 'hair2'])
    # 後頭部から続く大きな面を保ち、毛先に向かって流れを分ける。
    hair.tube([(0, .072, 1.810, .106, .074), (0, .088, 1.699, .168, .119),
               (0, .126, 1.550, .196, .116), (0, .164, 1.390, .201, .085),
               (.009, .209, 1.211, .212, .079), (.013, .248, 1.024, .213, .078),
               (.002, .278, .871, .181, .068), (-.038, .308, .690, .135, .056),
               (-.096, .336, .519, .079, .038), (-.12, .354, .407, .032, .018),
               (-.120, .381, .316, .003, .003)], n=14, sides=48)
    for s in (-1, 1):
        hair.tube([(.138*s, .028, 1.705, .038, .046), (.15*s, .025, 1.555, .056, .067),
                   (.155*s, .066, 1.408, .055, .060), (.188*s, .156, 1.23, .064, .054),
                   (.220*s, .208, 1.07, .065, .054), (.240*s, .236, .940, .046, .036),
                   (.210*s, .254, .826-.017*s, .003, .003)], back=(-.41*s, 1, 0))
        hair.tube([(.120*s, .172, 1.488, .054, .042), (.154*s, .242, 1.226, .061, .037),
                   (.156*s, .292, .972, .055, .031), (.122*s-.017, .341, .750, .047, .036),
                   (.071*s-.078, .375, .530, .034, .022), (.056*s-.108, .391, .42, .017, .015),
                   (.045*s-.106, .406, .341+.035*s, .003, .003)])
    hair.tube([(.148, .084, 1.625, .043, .044), (.186, .108, 1.401, .040, .034),
               (.236, .164, 1.241, .050, .040), (.309, .196, 1.105, .048, .031),
               (.360, .226, .980, .026, .023), (.341, .261, .884, .002, .003)])
    return hair


def costume():
    neck = Part('neck', voxel=.0058, tris=112)
    neck.bones = ['neck', 'chest']
    neck.chain([(0, .012, 1.351, .068), (0, .005, 1.431, .054),
                (0, -.018, 1.513, .057)], k=.018, mat='arm')
    wrap = Flow('wrap', 770, ['hips', 'spine', 'chest', 'clav', 'tail1'])
    # 裾は左右で違う高さ。手前の上前を左寄りで交差させる。
    profile = spline([
        (1.458, .053, .056, .002), (1.431, .079, .079, .002),
        (1.374, .123, .100, .003), (1.328, .138, .113, .002),
        (1.283, .125, .121, -.002), (1.228, .102, .102, .007),
        (1.181, .104, .101, .012), (1.135, .124, .112, .013),
        (1.075, .148, .128, .013), (1.016, .175, .147, .015),
        (.971, .200, .161, .014), (.968, .198, .159, .014),
        (.979, .166, .137, .015), (1.005, .127, .108, .015)
    ], 6)
    a = np.linspace(0, 2 * np.pi, 144, endpoint=False)
    z, rx, ry, y0 = profile.T[:, :, None]
    x = rx * np.cos(a)
    front = ss(.05, -.55, np.sin(a))
    hem = .091 * np.maximum(1 - np.abs(np.cos(a) + .26), 0)**1.7
    z = z + ss(1.083, .969, z) * (hem * front + .013 * np.cos(a))
    pleat = (.010 * np.exp(-((z - 1.165 - .30*x) / .023)**2)
             + .008 * np.exp(-((z - 1.270 + 1.8*x) / .038)**2) * ss(1.16, 1.29, z))
    y = y0 + (ry + front * pleat) * np.sin(a)
    wrap.sections.append(np.stack([x, y, z], axis=2))
    return neck, wrap


def arms():
    arm = Part('arm', voxel=.0041, tris=990)
    arm.bones = ['clav', 'arm', 'fore', 'hand']
    arm.chain([(.082, .014, 1.350, .043), (.113, .015, 1.309, .046),
               (.127, .014, 1.225, .043), (.145, .018, 1.132, .040),
               (.159, .029, 1.058, .049), (.166, .039, .992, .052)],
              k=.012, mat='arm', mirror=True)
    arm.ball((.170, .042, .961), (.054, .038, .052), k=.02, mirror=True, mat='arm')
    for i, length in enumerate((.067, .095, .09, .065)):
        x = .128 + i * .028
        arm.chain([(x, .038, .962, .015), (x + .003, .042, .929, .014),
                   (x + .002 + .005*(i - 1), .039, .963 - length, .003)],
                  n=4, k=.005, mat='arm', mirror=True)
    return arm


# 水は回転する大きな二つの弧。縁の細い飛沫も同じ流れに乗せる。
ARCS = [
    (54, 216, 1.402, .638, .577, .049),
    (-5, 164, .264, .846, .592, .052),
    (-79, 47, .667, 1.274, .562, .017)
]
BUBBLES = [
    (-16, .657, .649, .074), (1, .507, .641, .058), (47, .192, .487, .048),
    (64, .768, .505, .069), (74, 1.025, .49, .021), (69, 1.151, .48, .035),
    (144, .481, .595, .074), (165, .762, .515, .028), (14, 1.190, .540, .034),
    (8, 1.116, .557, .021), (30, .917, .556, .016), (104, .127, .537, .043)
]


def current_frame(arc, n):
    i, (a0, a1, z0, z1, r, w) = arc
    t = np.linspace(0, 1, n)
    a = np.radians(a0 + (a1 - a0) * t)
    radius = r * (1 + .055 * np.cos(2*a + i) + .025*np.sin(3*a+i))
    if i == 1:
        radius += .108 * ss(.32, 0, t)
    z = z0 + (z1 - z0)*t + .031*np.sin(2*a - .5)
    mid = np.c_[radius*np.cos(a), .02 + radius*np.sin(a), z]
    wide, thick = sweep_frame(mid, np.c_[np.cos(a), np.sin(a), 0*t])
    amp = .041 + np.sin(t*np.pi)**.77 * (1 + .18*np.sin(4*a+i))
    twist = (.44 * np.sin(3*a))[:, None]
    return (mid, (wide + twist*thick) * (w*amp)[:, None],
            (thick - twist*wide) * (.012*amp)[:, None])


def currents():
    water = Flow('water', 835, ['orbit'])
    for arc in enumerate(ARCS):
        water.ellipse(*current_frame(arc, 165), sides=14)
    bubble = Part('bubble', voxel=.007, tris=716, bone='orbit', only=True)
    for a, z, r, q in BUBBLES:
        a = np.radians(a)
        bubble.ball((r*np.cos(a), .02 + r*np.sin(a), z), (q, q*.96, q*1.09), mat='water', k=.003)
    return water, bubble


def parts():
    return [*portrait(), long_hair(), *costume(), arms(), *fish(), *currents()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def face(P):
    x, y, z = P.T
    front = ss(-.08, -.12, y)
    col = np.tile(COL['skin'], (len(x), 1))
    col = mix(col, rgb(85, 175, 255), .36*ss(.094, .158, x) + .21*ss(1.63, 1.755, z))
    # 瞳は上をまぶたで切り、下の青い三日月と細い白い弧を残す。
    u = (x - .070) / .0245
    v = (z - 1.607) / .039
    iris = (np.abs(u)**2.45 + np.abs(v)**2.45)**(1/2.45)
    dx = (x - .064) / .050
    lid = 1.630 - .019*dx**2 - .005*dx**4
    under = ss(.0015, -.0015, z - lid)
    m = ss(1.04, .975, iris) * under * front
    blue = mix(rgb(11, 19, 79), rgb(46, 80, 184), ss(.03, -.77, v))
    blue = mix(blue, rgb(7, 13, 76), ss(.78, .94, iris))
    col = mix(col, blue, m)
    arc = v + .69 - .42 * u*u
    col = mix(col, rgb(128, 193, 255), ss(.159, .04, np.abs(arc)) * m * ss(.78, .44, np.abs(u)))
    col = mix(col, rgb(249, 255, 255), ss(.106, .018, np.abs(arc)) * m * ss(.62, .34, np.abs(u)))
    thickness = .0035 + .003 * ss(.047, .103, x)
    col = mix(col, rgb(7, 14, 72), ss(thickness + .001, thickness - .001, np.abs(z-lid))
              * ss(.044, .051, x) * ss(.118, .111, x + .28*(z-1.609)) * front)
    brow = (x - .062) / .032
    col = mix(col, rgb(16, 54, 195), ss(.0052, .0014, np.abs(z-1.678+.009*brow**2))
              * ss(1.1, .65, np.abs(brow)) * front)
    col = mix(col, rgb(20, 50, 147), ss(.005, .002, np.hypot(x, .82*(z - 1.567))) * front)
    smile = (x / .015)**2
    col = mix(col, rgb(12, 33, 132), ss(1.538, 1.540, z) * ss(1.550, 1.548, z)
              * ss(.001, -.001, 1.538 + .010*smile - z) * front)
    return col


def paint_wrap(P):
    x, y, z = P.T
    c = np.tile(COL['white'], (len(x), 1))
    f = ss(.02, -.06, y)
    # 白い衣の中にも青い襟布を入れ、首元まで覆う。
    collar = z - 1.356 - 2.75 * np.abs(x)
    c = mix(c, rgb(20, 115, 255), ss(-.003, .002, collar) * f)
    c = mix(c, rgb(26, 80, 217), ss(.015, .002, collar) * ss(-.004, .001, collar)*f)
    lapel = z - 1.356 + 2.75*x
    c = mix(c, COL['fold'], ss(.018, .003, np.abs(lapel)) * f * ss(1.19, 1.28, z))
    # 下前は衿が合わさるところで止める。帯状の厚みと裾の返しも別々に描く。
    under = z - 1.354 - 2.31*x
    c = mix(c, rgb(146, 188, 255), ss(.016, .003, np.abs(under)) *
            ss(1.35, 1.40, z)*ss(.014, .055, x)*f)
    for h, slope, curve, start, end in [(1.254, -.17, 3., .065, .132),
                                         (1.146, .37, -.4, .106, .146),
                                         (1.078, .03, 2.9, .084, .155),
                                         (1.035, -.50, .30, .09, .15)]:
        d = z - h - x*slope - x*x*curve
        mask = ss(end, start, np.abs(x))*f
        if h > 1.2:
            mask *= ss(.027, .077, np.abs(x))
        if h < 1.05:
            mask *= ss(-.098, -.042, x)
        c = mix(c, rgb(173, 192, 254), .9*ss(-.052, -.006, d)*ss(.0, -.006, d)*mask)
        c = mix(c, COL['fold'], .85*ss(.007, .001, np.abs(d))*mask)
    edge = z - 1.10 + .54*(x+.08) - 2.08*(x+.084)**2
    c = mix(c, COL['fold'], ss(.007, .002, np.abs(edge)) * f*ss(-.083, -.056, x)*ss(.08, .026, x))
    return c


def caustics(p, u, v, noise, columns=6):
    """水面の集光線。少しずつずれた節点から、横に広い不揃いの網目を作る。"""
    q = np.c_[u + .15*np.sin(3.9*v) + .71*noise(p*9),
              v + .45*noise(p*[9, 8, 4]) + .095*np.sin(u*(np.pi*8/columns) + v)]
    rng = np.random.default_rng(31)
    sites = np.mgrid[0:6, -3:16].reshape(2, -1).T.astype(float)
    sites[:, 0] += (sites[:, 1] % 2) * .47
    sites += rng.uniform(-.36, .36, sites.shape)
    if columns == 4:
        sites = sites.reshape(6, -1, 2)[1:5].reshape(-1, 2)
    sites = np.vstack([sites - (columns, 0), sites, sites + (columns, 0)])
    d = cKDTree(sites).query(q, k=2)[0]
    return d[:, 1] - d[:, 0]


def paint_tail(P, noise):
    # 図柄の座標も尾の中心線に沿わせて一周つなぐ。
    path = spline(TAIL, 80)[:, :3]
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    i = cKDTree(path).query(P)[1]
    w, h = sweep_frame(path, (0, 1, 0))
    delta = P - path[i]
    a = np.arctan2((delta*w[i]).sum(1), -(delta*h[i]).sum(1))
    s = arc[i]
    c = mix(COL['tail'], rgb(0, 50, 255), .88*ss(.54, .99, s) + .38*ss(.82, 1.24, np.abs(a)))
    c = mix(c, rgb(6, 110, 255), .57*ss(.34, .57, noise(P*[5, 5, 8])) * ss(.91, .48, s))
    net = caustics(P, a*(3/np.pi)+3, 12.2*s + .32*np.sin(a*2 + s*9), noise)
    m = ss(.92, .66, s)
    c = mix(c, rgb(40, 145, 255), .51*ss(.24, .05, net)*m)
    c = mix(c, COL['line'], ss(.115, .047, net)*m)
    swell = s - .876 + .027*np.sin(a*3+.5)
    c = mix(c, rgb(69, 147, 255), ss(.012, .005, np.abs(swell)))
    c = mix(c, rgb(215, 243, 255), .84*ss(.14, .016, np.abs(a+1.23))*ss(.91, .60, s))
    for az, t, w0, h0 in ((.18, .169, .054, .012), (.205, .221, .118, .043), (.269, .331, .078, .036)):
        d = np.hypot((a - az - .65*(s-t)) / w0, (s-t)/h0)
        c = mix(c, rgb(20, 54, 206), ss(1.24, 1.09, d))
        c = mix(c, rgb(249, 255, 255), ss(1.01, .84, d))
    return c


def paint_fin(P, N):
    x, _, z = (P - [.037, 0, .021]).T
    # 二枚のひれに同じ水色の地と、反対向きの群青の切り返し。
    upper = z - .102 + .47*(x-.423)
    high = z - .151 - 25*(x-.468)**2
    low = .404 - x - 14*(z-.032)**2
    d = np.where(upper > 0, high, low)
    c = mix(rgb(34, 131, 255), rgb(0, 51, 250), ss(-.003, .002, d))
    c = mix(c, rgb(103, 189, 255), ss(.007, .001, np.abs(d))*.73)
    ray = z - .144 + .59*(x-.355)
    c = mix(c, rgb(210, 238, 255), ss(.022, .008, np.abs(ray)) *
            ss(.321, .424, x) * ss(.54, .42, x))
    return mix(c, rgb(1, 39, 205), .62*ss(.54, .17, np.abs(N[:, 1])))


def paint_hair(part, P, N):
    x, y, z = P.T
    nx, ny, nz = N.T
    c = mix(COL['deep'], COL['hair'], .76 - .26*ny + .32*nz)
    if part == 'hair':
        angle = np.arctan2(np.abs(x), .01-y)
        c = mix(c, rgb(0, 88, 255), ss(1.565, 1.80, z)*.92)
        # 額の房の縁と、頭の丸みに沿った二本のつや。
        c = mix(c, rgb(0, 34, 219), .68*ss(.06, -.24, nz))
        c = mix(c, rgb(4, 39, 215), .38*ss(.34, .82, np.abs(nx))*ss(1.78, 1.67, z))
        right = x > 0
        shine = 1.842 - .090*(angle-.23)**2
        width = .017 * ss(.075, .55, angle) * ss(1.36, .85, angle)
        fork = ss(.006, .001, np.abs(z - shine + .016)) * ss(.21, .44, angle) * ss(.75, .58, angle)
        ray = ss(.006, .002, np.abs(z-shine+.043)) * ss(.42, .56, angle) * ss(.82, .63, angle)
        short = 1.877 - .104*angle**2
        short_w = .010*ss(.52, .75, angle)*ss(1.07, .88, angle)
        sheen = ss(width+.002, width-.001, np.abs(z-shine))*ss(.0, .003, width)
        glint = ss(short_w+.002, short_w-.002, np.abs(z-short))*ss(0, .003, short_w)
        c = mix(c, COL['shine'], np.where(right, sheen + fork + ray, glint))
    else:
        # 毛先に向かう流れに、背面だけ水面の反射を横に重ねる。
        side = np.abs(x + .09*ss(.93, .43, z))
        c = mix(c, rgb(3, 30, 180), .48*ss(.45, .8, np.abs(nx)))
        phase = z + .017*np.sin(x*14 + z*5) + .045*x
        band = np.exp(-((phase-.98)/.042)**2) + .57*np.exp(-((phase-1.462)/.041)**2)
        band += .34*np.exp(-((phase-.648)/.026)**2) + .24*np.cos(phase*32)**2
        c = mix(c, rgb(25, 118, 255), .65*band * ss(.07, .26, y))
        streak = .43 * ss(.87, .985, -ny) * ss(.13, .195, side)
        streak += .9*ss(.86, .98, np.abs(nx))*ss(.14, .20, side)
        c = mix(c, rgb(43, 143, 255), streak*ss(.86, 1.03, z)*ss(1.61, 1.31, z))
        # 耳の下から始まる細い反射。右の房は先へ向けて大きく外へ振れる。
        edge = np.where(x > 0, .199 + .72*(1.46-z)**2, .188 + .134*(1.48-z))
        line = ss(.020, .005, np.abs(np.abs(x)-edge)) * ss(-.05, -.73, ny)
        c = mix(c, rgb(77, 185, 255), line*ss(1.56, 1.41, z)*ss(1.043, 1.212, z))
        c = mix(c, rgb(0, 27, 179), .55*ss(.94, .62, z)*ss(.015, .085, side))
        glint = ss(.017, .004, np.abs(side-.047-.165*(z-.46)))
        c = mix(c, rgb(35, 101, 240), glint*ss(.35, .54, z)*ss(.91, .64, z)*ss(.27, .37, y))
        c = mix(c, rgb(0, 37, 206), .43*ss(.22, .06, side)*ss(.79, .57, z))
    # 後頭部の二つの面は同じ色でつなぐ。
    back = ss(.036, .134, y) * ss(1.471, 1.57, z)
    crown = mix(rgb(0, 55, 225), rgb(6, 102, 255), ss(1.62, 1.84, z))
    crest = 1.836 - 1.63*x*x
    crown = mix(crown, rgb(106, 196, 255), .85*ss(.034, .004, np.abs(z-crest)) *
                ss(.034, .10, np.abs(x))*ss(1.65, 1.76, z))
    return mix(c, crown, back)


def paint_water(P):
    # 水流に沿う明るいすじ、透き通って見える青い底、白いふち。
    mid, wide, _ = [np.vstack(a) for a in zip(*(current_frame(a, 600) for a in enumerate(ARCS)))]
    i = cKDTree(mid).query(P)[1]
    u = ((P-mid[i])*wide[i]).sum(1) / np.maximum((wide[i]**2).sum(1), 1e-7)
    t = i * (2*np.pi / 600)
    u = u + .07*np.cos(t*5)
    c = mix(rgb(77, 171, 255), rgb(9, 66, 196), ss(-.65, .55, u))
    c = mix(c, rgb(60, 146, 252), .55*ss(.1, 1., np.sin(13*u + 2*np.cos(4*t))))
    stripes = ss(.26, .03, np.abs(u+.47-.17*np.sin(3*t)))
    stripes += ss(.19, .05, np.abs(u-.40-.16*np.sin(2*t)))
    return mix(c, rgb(231, 251, 255), stripes*.80 + ss(.72, .99, np.abs(u)))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'head':
        jaw = ss(-.66, -.93, N[:, 2]) * ss(-.075, -.117, y)
        return mix(face(P), rgb(25, 97, 224), .55*jaw)
    if part == 'ear':
        d = z - 1.591 - .38 * (x - .20)
        c = mix(C, rgb(38, 115, 248), ss(.012, .003, np.abs(d)) * ss(.27, .225, x))
        return mix(c, rgb(31, 90, 213), .70*ss(.59, .24, np.abs(N[:, 1])))
    if part == 'neck':
        return mix(C, rgb(41, 132, 246), ss(1.50, 1.39, z))
    if part == 'wrap':
        return paint_wrap(P)
    if part == 'arm':
        c = mix(C, rgb(48, 118, 242), .56 * ss(-.12, .72, N[:, 1]))
        c = mix(c, rgb(152, 218, 255), .5*ss(.58, .72, noise(P*[6, 9, 14])))
        a = np.arctan2(x - .14 + .12*(z - 1.15), -(y-.027))
        net = caustics(P, a*2/np.pi+3, (z-.85)*16, noise, columns=4)
        return mix(c, rgb(232, 250, 255), ss(.113, .026, net)*ss(.961, 1.017, z)*ss(1.278, 1.19, z))
    if part == 'tail':
        return paint_tail(P, noise)
    if part == 'fin':
        return paint_fin(P, N)
    if part in ('hair', 'mane'):
        return paint_hair(part, P, N)
    if part == 'water':
        return paint_water(P)
    if part == 'bubble':
        nx, ny, nz = N.T
        rim = np.abs(ny)
        c = mix(rgb(46, 142, 247), rgb(86, 183, 255), ss(-.47, .46, nz - .18*nx))
        c = mix(c, rgb(21, 86, 209), .75*ss(.16, .84, nz))
        c = mix(c, rgb(189, 230, 255), .83*ss(.70, .18, rim))
        spark = ss(.80, .93, N @ [-.43, -.56, .71]) + ss(.82, .94, N @ [-.48, .61, .65])
        spark += ss(.977, .994, .35*nx + .77*rim + .55*nz)
        line = nz + .62 - .27*nx*nx + .10*nx
        return mix(c, rgb(251, 254, 255), spark + ss(.18, .05, np.abs(line)) * .75)
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'hair': .66, 'mane': .60, 'arm': .43, 'water': .22,
             'tail': .46, 'fin': .42, 'bubble': .28}.get(part, .82)

    def surface(q):
        height = np.zeros(len(q))
        if part in ('hair', 'mane'):
            # 後頭部と長い髪の境目は、同じ丸みに沿って法線をなじませる。
            x, y, z = q.T
            back = ss(.113, .188, y) * ss(1.49, 1.59, z) * ss(1.76, 1.67, z)
            dome = .232 - 2.45*x*x - .087*(z - 1.61) - 2.5*np.maximum(z - 1.66, 0)**2
            height = .82 * (dome - y) * back
        return height, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return surface
