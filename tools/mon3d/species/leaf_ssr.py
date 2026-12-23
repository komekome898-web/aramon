"""機械樹竜トライドラ。金の双竜と鋼の竜、金網の翼、四本の鉤爪。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from sculpt import Part, rot, smoothstep as ss, spline
from leaf import MOTION

NAME = 'leaf_ssr'
CRISP = True
EXTRA = {'glow': .44, 'dim': .56, 'bound': 1.75}
SHADE = (.39, .39, .47)
PALETTE = {
    'skin': (140, 148, 170), 'gold': (223, 143, 14), 'green': (60, 142, 50),
    'red': (245, 4, 10), 'black': (22, 17, 22), 'net': (197, 122, 8),
}
TEXEL = {
    'hull': 1.43, 'reactor': 1.76, 'port': .96, 'collar': .85,
    'dragon': 1.7, 'mask': 1.68, 'eye': 2., 'wire': .8,
    'neck': 1.13, 'spine': 1.23, 'spur': .82, 'leg': .98, 'claw': 1.06,
    'sail': 1.01, 'strut': .95, 'hinge': .99,
}
BONES = {
    'hips':    (None, (0, 0, .510), (0, 0, .828)),
    'spine':   ('hips', (0, 0, .828), (0, 0, 1.14)),
    'jaw':     ('hips', (0, -.24, .46), (0, -.36, .42)),
    'crest1':  ('spine', (0, .022, 1.13), (0, .080, 1.42)),
    'crest2':  ('crest1', (0, .080, 1.42), (0, -.03, 1.74)),
    'ear1L':   ('spine', (.15, -.045, 1.125), (.312, -.020, 1.353)),
    'ear2L':   ('ear1L', (.312, -.020, 1.353), (.446, -.037, 1.725)),
    'armL':    ('spine', (.354, .051, .982), (.650, .131, 1.046)),
    'foreL':   ('armL', (.650, .131, 1.046), (.954, .182, 1.169)),
    'thighL':  ('hips', (.148, .092, .53), (.439, .100, .479)),
    'shinL':   ('thighL', (.439, .100, .479), (.728, .223, .434)),
    'footL':   ('shinL', (.728, .223, .434), (1.072, .145, .225)),
    'fthighL': ('hips', (.103, -.115, .515), (.316, -.098, .438)),
    'fshinL':  ('fthighL', (.316, -.098, .438), (.521, -.190, .339)),
    'ffootL':  ('fshinL', (.521, -.190, .339), (.783, -.227, .028)),
}
BONE_R = {
    'hips': .138, 'spine': .111, 'jaw': .08, 'crest1': .091, 'crest2': .093,
    'ear1': .091, 'ear2': .092, 'arm': .14, 'fore': .135,
    'thigh': .112, 'shin': .1, 'foot': .1, 'fthigh': .101, 'fshin': .10, 'ffoot': .10,
}


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-10)


def rgb(*v):
    return np.array(v) / 255.


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0., 1.)[:, None]


def band(x, r, soft=.003):
    return ss(r + soft, r - soft, np.abs(x))


def linear_rows(rows, step):
    # 断面間の距離に合わせて、法線転写に使う点を増やす。
    rows = np.array(rows, float)
    d = np.max(abs(np.diff(rows, axis=0)), axis=1)
    return np.vstack([*(np.linspace(a, b, max(1, int(np.ceil(l/step))), endpoint=False)
                        for a, b, l in zip(rows, rows[1:], d)), rows[-1]])


class Turned(Part):
    """軸に直交する断面をつなぐ。旋盤部品の段差と、曲がるホースを共通に扱う。"""
    def __init__(self, name, tris, bones, only=False):
        super().__init__(name, voxel=.0001, tris=tris, only=only)
        self.bones = [bones] if isinstance(bones, str) else bones
        self.grids = []

    def lathe(self, origin, axis, profile, half=False, step=.004, sides=56):
        # 正中面を含む部品は断面の半周だけ。軸方向に進みながら右手の向きに回す。
        d = unit(np.array(axis, float))
        u = unit(np.cross([1., 0., 0.], d)) if abs(d[0]) < .90 else unit(np.cross([0., 0., 1.], d))
        v = np.cross(d, u)
        a = np.linspace(0, np.pi, sides//2+1) if half else np.arange(sides)*2*np.pi/sides
        f = np.cos(a)[:, None]*u + np.sin(a)[:, None]*v
        t, r = linear_rows(profile, step).T
        self.grids.append((origin + t[:, None, None]*d + r[:, None, None]*f, half))

    def sweep(self, rows, guide=(0, -1, 0), sides=40, steps=22, smooth=True, power=1):
        c = spline(rows, steps) if smooth else linear_rows(rows, .003)
        p = c[:, :3]
        d = unit(np.gradient(p, axis=0))
        v = unit(np.cross(d, guide))
        u = np.cross(v, d)
        a = np.arange(sides)*2*np.pi/sides
        def radial(t, radius):
            return (np.sign(t)*abs(t)**power)[None, :, None]*radius[:, None, None]
        g = p[:, None] + u[:, None]*radial(np.cos(a), c[:, 3]) + v[:, None]*radial(np.sin(a), c[:, -1])
        self.grids.append((g, False))

    def mesh(self, half=False):
        vs, ts, n = [], [], 0
        for g, split in self.grids:
            idx = np.arange(g.size//3).reshape(g.shape[:2]) + n
            n += idx.size
            vs.append(g.reshape(-1, 3))
            if not split:
                idx = np.c_[idx, idx[:, 0]]
            a, b, c, d = (t.ravel() for t in (idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]))
            ts.extend([np.c_[a, b, c], np.c_[a, c, d]])
            for row, ring in ((idx[0, ::-1], g[0]), (idx[-1], g[-1])):
                cap = (ring[0]+ring[-1])*.5 if split else ring.mean(axis=0)
                vs.append(cap[None])
                ts.append(np.c_[row[:-1], row[1:], np.full(len(row)-1, n)])
                n += 1
        return np.vstack(vs), np.vstack(ts)


class Hose:
    """曲線の弧長と周方向の角度を求める。鱗と首輪を曲がりに沿わせる。"""
    def __init__(self, rows):
        self.rows = rows
        c = spline(rows, 80)
        self.p = c[:, :3]
        self.d = unit(np.gradient(self.p, axis=0))
        self.v = unit(np.cross(self.d, (0, -1, 0)))
        self.u = np.cross(self.v, self.d)
        self.s = np.r_[0., np.cumsum(np.linalg.norm(np.diff(self.p, axis=0), axis=1))]
        self.tree = cKDTree(self.p)

    def uv(self, P):
        i = self.tree.query(P)[1]
        q = P - self.p[i]
        def proj(v):
            return np.einsum('ij,ij->i', q, v[i])
        return self.s[i] + proj(self.d), np.arctan2(proj(self.v), proj(self.u))


Z = .866
CENTER = np.array([0, 0, Z])
# ノズルごとに取付点、向き、口径。中央下の一本は太い。
PORTS = [
    ((.210, .209, Z+.036), (.64, .769, .034), .051),
    ((.150, .200, Z-.138), (.46, .740, -.49), .051),
    ((0, .196, Z-.203), (0, .79, -.61), .068),
]


class Shell:
    """装甲の回転体。極に細長い三角形が集中しないよう等間隔の距離場で彫る。"""
    profile = [(-.356, .025), (-.344, .102), (-.302, .205), (-.23, .306),
               (-.220, .306), (-.209, .330), (-.188, .350), (-.124, .384),
               (-.112, .388), (-.102, .378), (-.093, .389), (-.022, .396),
               (.052, .391), (.128, .368), (.195, .330), (.261, .263), (.304, .18),
               (.329, .116), (.334, .012)]
    radius = PchipInterpolator(*zip(*profile))

    def bounds(self):
        return CENTER-[.40, .40, .36], CENTER+[.40, .40, .34]

    def dist(self, x, y, z):
        h = z-Z
        r = self.radius(np.clip(h.astype(float), -.356, .334))
        return np.maximum(np.hypot(x, y)-r, np.maximum(-h-.356, h-.334))


class Socket:
    def bounds(self):
        return CENTER+[-.173, .30, -.173], CENTER+[.173, .434, .173]

    def dist(self, x, y, z):
        r = np.hypot(x, z-Z)
        top = np.interp(r, [.0, .091, .100, .113, .129, .150, .164, .175],
                        [.406, .406, .424, .424, .399, .394, .391, .372])
        return np.maximum(np.maximum(y-top, .318-y), r-.173)


def body():
    hull = Part('hull', voxel=.005, tris=762, bone='spine')
    hull.add(Shell())
    plate = Part('reactor', voxel=.0034, tris=278, bone='spine')
    plate.add(Socket())
    ports = []
    for j, (p, d, r) in enumerate(PORTS):
        part = Turned('port', 224 if j < 2 else 132, 'spine')
        part.lathe(np.array(p), d, [
            (.029, 1.23*r), (.096, 1.33*r), (.103, .90*r), (.183, 1.02*r),
            (.190, 1.19*r), (.209, 1.17*r), (.212, .88*r), (.162, .82*r),
            (.155, .008)], half=j == 2, sides=64, step=.003)
        ports.append(part)
    collar = Turned('collar', 164, 'spine')
    for p, d, r, half in [([0, .026, 1.157], [0, 0, 1], .111, True),
                          ([.168, -.046, 1.128], [.59, -.17, .81], .105, False)]:
        collar.lathe(p, d, [(-.061, r), (.052, r*1.06), (.067, r*.98), (.068, r*.81), (.022, .077)], half)
    return [hull, plate, *ports, collar]


NECK = Hose([(.121, -.037, 1.080, .083), (.212, -.061, 1.151, .087),
             (.298, -.072, 1.233, .086), (.315, -.043, 1.336, .081),
             (.274, .009, 1.463, .076), (.270, .052, 1.568, .071),
             (.316, .066, 1.658, .071), (.392, .021, 1.697, .070),
             (.45, -.060, 1.691, .073)])
SPINE = Hose([(0, .018, 1.132, .102), (-.029, .003, 1.249, .103),
              (-.035, .012, 1.35, .093), (.006, .044, 1.453, .086),
              (.056, .070, 1.562, .082), (.044, .039, 1.666, .084),
              (.013, -.048, 1.731, .084)])
LEGS = [
    Hose([(.136, .090, .594, .086), (.145, .118, .461, .072),
          (.187, .139, .351, .066), (.261, .151, .312, .064),
          (.371, .159, .367, .064), (.462, .179, .479, .067),
          (.564, .206, .558, .066), (.657, .214, .534, .065),
          (.740, .226, .423, .048)]),
    Hose([(.073, -.101, .585, .077), (.071, -.126, .443, .071),
          (.100, -.143, .357, .072), (.168, -.154, .302, .070),
          (.254, -.153, .333, .066), (.338, -.149, .427, .066),
          (.419, -.145, .458, .065), (.475, -.161, .424, .064),
          (.533, -.199, .327, .048)])]


def necks():
    n = Turned('neck', 596, ['spine', 'ear1', 'ear2'])
    n.sweep(NECK.rows, sides=96)
    m = Turned('spine', 328, ['spine', 'crest1', 'crest2'], only=True)
    m.sweep(SPINE.rows, sides=128, steps=30)
    barb = Turned('spur', 164, ['spine', 'ear1', 'ear2'])
    for i in (385, 417, 451, 485, 518, 551):
        p, u, d = NECK.p[i], -NECK.v[i], NECK.d[i]
        a = p + u*.056
        barb.sweep([(*a, .020), (*(a+u*.023-d*.021), .020), (*(a+u*.055-d*.077), .001)], sides=12, steps=7)
    return [n, m, barb]


# 竜のローカル座標は正面が -y。中央の額を少し起こし、左右の顎を外に向ける。
DRAGON = np.array([.459, -.084, 1.705]), rot(26, 0, 50)
MASK = np.array([.014, -.087, 1.758]), rot(16)


def heads():
    out = []
    for central, (c, R) in enumerate((DRAGON, MASK)):
        bone = 'crest2' if central else 'ear2'
        def at(x, y, z):
            return c + R @ [x, y, z]

        def curve(p, points, mat='skin', k=.006):
            p.chain([(*at(x, y, z), r) for x, y, z, r in points], mat=mat, k=k, n=4)

        h = Part('mask' if central else 'dragon', voxel=.0035, tris=548 if central else 980,
                 bone=bone, only=bool(central), soft=.0016)
        eyes = Part('eye', voxel=.0026, tris=72 if central else 116, bone=bone, only=bool(central))
        out.extend([h, eyes])
        if central:
            h.box(at(0, -.002, .012), (.105, .101, .103), R, round=.046)
            h.block(at(0, -.093, -.006), (.094, .065, .080), R,
                    chip=.39, taper=(1.43, 1.2), k=.009)
            h.block(at(0, -.166, -.027), (.055, .061, .043), R,
                    taper=(1.4, 1), chip=.30, k=.008)
            h.box(at(0, -.136, -.076), (.047, .078, .019), R, round=.013, k=.005)
            h.box(at(0, -.015, .115), (.026, .070, .016), R, round=.009, k=.004)
            wires = Turned('wire', 284, bone, only=True)
            out.append(wires)
        else:
            h.ball(c, (.105, .105, .091), R)
            h.ball(at(0, -.094, .022), (.080, .113, .058), R, k=.015)
            h.ball(at(0, -.173, .010), (.063, .081, .046), R, k=.015)
            h.ball(at(0, -.054, -.05), (.080, .081, .059), R, k=.014)
            # 口の奥と下顎を分ける。歯列は口の内側に沿わせて描く。
            h.ball(at(0, -.154, -.045), (.047, .085, .032), R, k=.009, mat='black')
            curve(h, [(0, -.036, -.065, .047), (0, -.123, -.084, .032),
                      (0, -.20, -.081, .026), (0, -.228, -.064, .016)])
            curve(h, [(0, -.136, .060, .021), (0, -.063, .091, .020), (0, -.006, .151, .002)])

        for g in (-1, 1):
            if central:
                # 視線を挟むV字の面取りと二本のアンテナ
                h.box(at(.104*g, -.010, .007), (.025, .053, .041), R, round=.012, k=.004)
                curve(h, [(.016*g, -.155, .043, .026), (.058*g, -.11, .084, .032),
                          (.080*g, -.034, .112, .029)])
                curve(h, [(.074*g, -.049, .098, .031), (.096*g, -.023, .176, .023),
                          (.121*g, .002, .281, .008)], k=.002)
                curve(h, [(.111*g, .013, .058, .016), (.138*g, .025, .101, .012),
                          (.143*g, .015, .156, .010), (.17*g, .01, .19, .006)])
                eyes.ball(at(.056*g, -.145, .023), (.035, .019, .024), R @ rot(0, -28*g), mat='red')
                wires.sweep([(*at(g*x, y, z), .010) for x, y, z in [
                    (.108, .003, .011), (.149, .077, -.052), (.133, .182, -.127),
                    (.081, .182, -.100), (.064, .116, -.04), (.047, .084, .068)]], sides=16, steps=10)
                # 襟に戻る細い束。二本をわずかにずらして後ろ姿にも奥行きを出す。
                wires.sweep([(*at(g*x, y, z), .009) for x, y, z in [
                    (.017, .074, .094), (.040, .125, .119+g*.018), (.106, .166, .059),
                    (.096, .212, -.055), (.048, .210, -.104), (.038, .148, -.112)]],
                    guide=(1, 0, 0), sides=14, steps=8)
            else:
                # 鼻梁、突き出た眉、目の下から耳へ続く稜線
                curve(h, [(.025*g, -.175, .045, .018), (.044*g, -.122, .081, .026),
                          (.074*g, -.035, .089, .033), (.085*g, .025, .101, .020)])
                curve(h, [(.041*g, -.188, .002, .017), (.070*g, -.119, .001, .016),
                          (.096*g, -.042, .001, .022), (.115*g, .059, .047, .005)])
                # 先で反り返る一対の角
                curve(h, [(.064*g, -.008, .068, .035), (.090*g, .039, .143, .028),
                          (.142*g, .098, .219, .019), (.134*g, .128, .287, .002)])
                for y, z, w, length, rise in [(.002, .046, .167, .106, .133),
                                              (.010, .004, .175, .119, .059),
                                              (.003, -.037, .160, .098, .021)]:
                    h.cone(at(g*.077, y, z), at(g*w, length, z+rise), .023, .002, k=.005)
                eyes.ball(at(.071*g, -.103, .040), (.021, .044, .019),
                          R @ rot(0, 0, -g*25) @ rot(23), mat='red')
    return out


def legs():
    out = []
    for i, hose in enumerate(LEGS):
        prefix = 'f' if i else ''
        bone = prefix+'foot'
        p = Turned('leg', 522, ['hips', prefix+'thigh', prefix+'shin', bone])
        p.sweep(hose.rows, sides=80)
        out.append(p)
        # 継ぎ手、分岐する鉤爪と芯の赤い発光体
        root, d = CLAWS[i]
        side = unit(np.cross(d, [0, -1, 0]))
        up = np.cross(side, d)
        sleeve = Turned('cuff', 156, bone)
        sleeve.lathe(root, d, [(-.036, .068), (-.011, .072), (.084, .052),
                               (.099, .042), (.141, .038), (.166, .026)], sides=56)
        pin = Turned('pin', 44, bone)
        pin.lathe(root+.113*d, side, [(-.074,.017),(.074,.017)], sides=20)
        fork = Turned('claw', 264, bone)
        for g in (-1, 1):
            fork.sweep([(*(root + t*d + g*s*side), h, w)
                        for t, s, h, w in [(.133, .020, .024, .017), (.196, .073, .025, .024),
                                           (.257, .075, .027, .024), (.292, .057, .021, .019),
                                           (.396, .046, .010, .009)]],
                       guide=up, smooth=False, power=.55, sides=24)
        # 二股の間に、正面側は赤い管、背中側は口を広げた小さな排気筒。
        nozzle = Turned('exhaust', 128, bone)
        nozzle.lathe(root+.170*d-.014*up, unit(.66*d-.80*up),
                     [(-.035, .024), (.088, .041), (.117, .045), (.118, .033), (.094, .031)], sides=32)
        lamp = Turned('laser', 80, bone)
        lamp.lathe(root, d, [(.145, .014), (.206, .018), (.212, .028), (.297, .027), (.310, .010)], sides=36)
        out.extend([sleeve, pin, fork, lamp, nozzle])
    return out


CLAWS = [
    (np.array([.730, .223, .434]), unit(np.array([.860, -.12, -.494]))),
    (np.array([.521, -.190, .339]), unit(np.array([.636, -.093, -.737]))),
]
HUB = np.array([.404, .082, 1.034])
TIPS = np.array([[1.024, -.125, 1.478], [1.007, .019, 1.146],
                 [.894, .138, .826], [.714, .195, .631]])
ROOTS = HUB + np.array([[0, 0, .056], [0, 0, .018], [0, 0, -.033], [0, 0, -.075]])
WING = ['arm', 'fore']
SPAR_SCALE = [1.21, 1., .91, .82]
SPAR_SECTIONS = [(.01, .030, .042), (.42, .031, .041), (.546, .022, .026),
                 (.80, .017, .016), (.817, .023, .024), (1., .001, .001)]
SCALLOPS = [.115, .095, .121]


def on_spar(i, t):
    return ROOTS[i] + (TIPS[i]-ROOTS[i])*t


def wings():
    out = []
    for i, f in enumerate(SPAR_SCALE):
        spar = Turned('strut', 164 if i == 0 else 136, WING)
        spar.sweep([(*on_spar(i, t), d*f, w*f) for t, d, w in SPAR_SECTIONS],
                   smooth=False, power=.66, sides=28)
        out.append(spar)
    hinge = Turned('hinge', 148, 'arm')
    hinge.lathe(HUB, [0, -1, 0], [(-.098, .041), (-.066, .100), (.049, .103),
                                 (.066, .079), (.073, .047), (.089, .043)])
    fin = Turned('spur', 52, 'arm')
    fin.sweep([(.320, .023, 1.035, .028), (.400, .026, 1.142, .043),
               (.519, .040, 1.248, .002)])
    wires = Turned('wire', 288, WING)
    for rows in [
        [(.395, .164, 1.029), (.581, .163, 1.076), (.687, .111, 1.129),
         (.717, .052, 1.205), (.743, .013, 1.258), on_spar(0, .568)],
        [(.401, .167, 1.032), (.518, .181, 1.010), (.594, .161, 1.058), on_spar(0, .393)],
        [(.412, .162, 1.034), (.513, .182, .910), (.637, .193, .911),
         on_spar(1, .49)]]:
        wires.sweep([(*p, .012) for p in rows], guide=(0, 1, 0), sides=16, steps=9)
    return [*out, hinge, fin, wires]


def sheets():
    out = []

    def edge(i):
        reach = [.819, .826, .829, .845][i]
        return [on_spar(i, t) for t in (.04, .44, reach)]

    for i, scallop in enumerate(SCALLOPS):
        out.append(dict(name='sail', a=edge(i), b=edge(i+1),
                        top=None, scallop=scallop, sag=.016, res=(5, 4),
                        out='net', inn='net', facing=(0, 1, 0), bones=WING))
    return out


def parts():
    return [*body(), *necks(), *heads(), *legs(), *wings()]


def displace(part, P, N):
    x, y, z = P.T
    h = z-Z
    if part == 'hull':
        inset = ss(-.009, .008, lens(x, h))*(y < -.15)
        front = ss(.11, .24, -y)
        mask = ss(-.004, .008, face_plate(x, h))
        guard = ss(-.005, .009, shoulder(x, h))
        return front*(mask*.021 + guard*.015 - inset*.028)
    if part == 'reactor':
        return ss(.33, .38, y)*ss(-.001, .009, latch(x, h))*.018
    return np.zeros(len(P))


INK = rgb(24, 17, 27)
CHROME = rgb(214, 223, 249)
DARK = rgb(52, 48, 65)


def metal(N, gold=False):
    """冷たい天光と地面の映り込み。高光沢の細い反射は法線マップでも拾う。"""
    x, y, z = N.T
    high = .85*z + .42*np.abs(y) - .29*x
    gleam = np.exp(-((high-.80)/.090)**2)
    rim = np.exp(-((high+.33)/.13)**2)
    if gold:
        c = mix(rgb(65, 30, 3), rgb(192, 108, 3), ss(-.36, .74, high))
        c = mix(c, rgb(249, 170, 25), .68*ss(.35, .82, high))
        c = mix(c, rgb(245, 141, 10), .40*rim)
        return mix(c, rgb(255, 241, 137), .83*gleam)
    c = mix(rgb(39, 35, 46), rgb(116, 123, 147), ss(-.24, .78, high))
    c = mix(c, rgb(165, 122, 78), .38*rim)
    c = mix(c, rgb(116, 151, 218), .50*np.exp(-((x-.78)/.16)**2))
    # 細い白い反射の両側で青みを変える。
    c = mix(c, rgb(36, 35, 49), .31*np.exp(-((high-.58)/.065)**2))
    return mix(c, CHROME, .89*gleam)


def etched(c, d, width=.005):
    c = mix(c, CHROME, .76*band(d-.008, width*.87))
    return mix(c, INK, .99*band(d, width))


def lens(x, h):
    u = x/.230
    return np.minimum(.051+.034*u*u-h, (1-np.hypot(u, (h-.094)/.171))*.186)


def face_plate(x, h):
    return np.minimum.reduce([.083+.22*(h-.195)-x, .240-h-.28*x,
                              h-.072-.66*x])


def shoulder(x, h):
    return np.minimum.reduce([x-.265-.48*h, .347+.19*h-x,
                              h+.062-.77*abs(x-.289), .197-h-.45*(x-.26)])


def latch(x, h):
    return np.minimum(.031-np.minimum(x, abs(h)), .030-abs(np.maximum(x, abs(h))-.144))


def rivet(c, r, size, gold=False):
    c = mix(c, INK, ss(size+.004, size-.001, r))
    if gold:
        return mix(c, rgb(237, 166, 64), ss(size-.002, size-.008, r))
    return mix(c, CHROME, ss(size-.003, size-.009, r))


def hull_color(P, N):
    x, y, h = (P-CENTER).T
    # 上下の装甲を帯で分ける。腹側には足の金色が映り込む。
    c = metal(N)
    c = mix(c, rgb(91, 111, 158), .40*ss(.24, .34, x))
    c = mix(c, rgb(236, 242, 255), .42*ss(.07, .23, h)*band(x-.078, .052, .106))
    c = mix(c, rgb(218, 227, 253), .52*band(x-.273+.18*h, .021, .042)*ss(-.127, .19, h))
    c = mix(c, rgb(253, 248, 232), .62*band(x-.112-.23*h, .017, .051)*band(h-.12, .067, .094))
    c = mix(c, rgb(166, 108, 47), .33*ss(-.13, -.31, h))
    belt = h+.130-.033*ss(0., .31, x)*ss(.05, -.14, y)
    c = mix(c, rgb(139, 137, 143), .59*band(h+.172, .049, .019))
    c = mix(c, rgb(217, 155, 74), .38*band(h+.225, .021, .058)*band(x-.241, .027, .06))
    c = mix(c, rgb(205, 208, 234), .67*band(belt+.017, .007, .005))
    c = etched(c, belt, .005)
    c = etched(c, h+.223+.013*ss(0., .11, x))
    c = etched(c, np.where(h<-.105, x-.282, y+.002))
    # 正面。首の台座から目の縁までの盾、左右の吸気窓と三条のスリット。
    front = etched(c, x, .0045)
    front = etched(front, np.where(h>.023, x-.187-.64*h, 1))
    shield = face_plate(x, h)
    front = mix(front, metal(N)*1.07, ss(-.003, .002, shield))
    front = etched(front, shield, .0075)
    front = etched(front, np.where(shield>.004, h-.122-.50*x, 1))
    front = etched(front, np.where(shield>.009, h-.195+.26*x, 1))
    u, v = x-.151, h-.181
    u, v = .928*u-.37*v, .37*u+.928*v
    panel = np.minimum(.034-abs(u), .041-abs(v))
    front = mix(front, front*.63, ss(-.004, .002, panel))
    front = etched(front, panel, .005)
    for t in (-.071, -.088, -.105):
        front = mix(front, INK, band(v-t, .005)*band(u, .034))
    guard = shoulder(x, h)
    front = mix(front, front*1.13, ss(-.004, .006, guard))
    front = etched(front, guard, .006)
    front = rivet(front, np.hypot(x-.303, h-.008), .016)
    front = etched(front, np.maximum(x-.244, .6*(.217-x)) + abs(h+.064)*.58-.002, .004)
    # 下の帯には対の六角の鋲、中央に小さい楔。
    d = np.maximum(abs(x-.128)*.66+abs(h+.181), abs(x-.128))-.025
    front = etched(front, d, .004)
    front = etched(front, np.maximum(.82*x+.49*abs(h+.280)-.059, abs(h+.280)-.045))
    front = etched(front, np.maximum(x-.042, abs(h+.153+.18*x)-.008), .004)
    # 胸のレンズ。内周の溝と中心の強い白光。
    d = lens(x, h)
    r = np.hypot(x, (h-.014)*1.20)
    v = mix(rgb(45, 0, 7), rgb(246, 0, 7), ss(.209, .052, r))
    v = mix(v, rgb(255, 86, 14), .67*band(r-.135, .0045))
    v = mix(v, rgb(121, 2, 8), .78*band(r-.161, .003))
    v = mix(v, rgb(255, 151, 126), .94*np.exp(-(r/.053)**2))
    v = mix(v, rgb(255, 255, 251), ss(.035, .008, r))
    front = mix(front, CHROME, ss(-.017, -.011, d))
    front = mix(front, INK, ss(-.011, -.005, d))
    front = mix(front, v, ss(-.001, .003, d))
    # 背面。放射状のパネル、真鍮の留め具、赤い放熱スリット。
    back = etched(c, np.where(h>0, h-.77*x, x+.43*h-.031))
    top = np.minimum(h-.173, .114+.66*(h-.173)-x)
    back = etched(back, top)
    back = etched(back, np.where(h>.176, x, 1.), .004)
    back = etched(back, np.hypot(x, h)-.174, .008)
    back = etched(back, np.maximum(.268-x, abs(h-.039)-.144), .007)
    for u, v in [(.089,.207), (.143,.168), (.204,.107), (.112,-.175),
                 (.241,-.19), (.287,.154), (.305,-.024)]:
        back = rivet(back, np.hypot(x-u, h-v), .0125, True)
    u, v = x-.190, h-.215
    u, v = .84*u-.54*v, .54*u+.84*v
    slit = np.minimum(.008-abs(abs(u)-.023), .031-abs(v))
    slit = np.maximum(slit, np.minimum(.008-abs(u), .031-abs(v)))
    back = mix(back, INK, ss(-.006, .000, slit))
    back = mix(back, rgb(239, 6, 8), ss(.000, .006, slit))
    return mix(front, back, ss(-.06, .05, y))


def reactor(P, N):
    x, _, h = (P-CENTER).T
    a = np.arctan2(h, x)
    r = np.hypot(x, h)
    c = metal(N)*.91
    c = mix(c, rgb(194, 201, 220), .42*band(r-.106, .012))
    c = mix(c, INK, band(r-.149, .022))
    c = mix(c, rgb(88, 77, 85), .87*band(r-.155, .004))
    for lo, hi, color in [(.48, 1.14, rgb(15, 217, 86)), (-1.23, -.56, rgb(30, 185, 71)),
                          (-.55, -.22, rgb(215, 41, 32))]:
        c = mix(c, color, band(r-.144, .005)*ss(lo, lo+.035, a)*ss(hi, hi-.035, a))
    c = etched(c, r-.123, .004)
    c = etched(c, r-.093, .006)
    # 薄紫の枠で緑の回路を囲う。対角に配線を折り、端子を並べる。
    board = mix(rgb(22, 18, 35), rgb(18, 108, 53), .39+.32*np.sin(h*322))
    trace = abs((h+.006+.85*np.maximum(x-.019, 0))%.025-.0125)
    board = mix(board, rgb(34, 205, 84), .78*band(trace, .0031)*ss(.006, .020, x))
    board = mix(board, rgb(164, 250, 153), .65*band(x-.065, .009)*band(abs(h)-.024, .0035))
    square = np.maximum(x, abs(h))
    board = mix(board, rgb(4, 8, 18), band(square-.055, .012))
    board = mix(board, rgb(163, 56, 196), band(square-.055, .006))
    board = mix(board, rgb(167, 233, 155), ss(.016, .004, np.hypot(x-.037, h-.033)))
    c = mix(c, board, ss(.093, .087, r))
    tab = latch(x, h)
    c = mix(c, .71*metal(N)+.29*CHROME, ss(-.003, .002, tab))
    c = etched(c, tab, .005)
    return mix(c, DARK, ss(.013, .020, tab))


def port_frame(P):
    if P[:, 2].mean() > Z-.082:
        return PORTS[0]
    return PORTS[1 if P[:, 0].max() > .14 else 2]


def port_color(P, N):
    p, d, r = port_frame(P)
    q = P - p
    t = q @ unit(d)
    a = np.linalg.norm(q - t[:, None]*unit(d), axis=1)/r
    c = metal(N)
    c = etched(c, t-.092)
    c *= (1-.48*ss(.51, .92, np.cos(t*375))*band(t-.145, .040))[:, None]
    c = etched(c, t-.185, .0045)
    c = mix(c, CHROME, .32*ss(.207, .211, t))
    bore = mix(rgb(11, 10, 17), rgb(65, 53, 63), .70*ss(.161, .215, t))
    return mix(c, bore, ss(.93, .79, a)*ss(.114, .148, t))


def scale_grid(s, a):
    u, v = s*25, a*(6/np.pi)
    m = np.abs(np.sin((u+v)*np.pi))
    n = np.abs(np.sin((u-v)*np.pi))
    return np.minimum(m, n)


def plating(P):
    s, a = SPINE.uv(P)
    v = abs(a)
    # 背面は金の板を一段折り、側面で鎧を噛み合わせる。
    # 曲がりの内側でも節の間隔を保つため、高さを少し混ぜる。
    h = (P[:, 2]-1.132)*1.09
    w = (.61*s+.39*h+.016*ss(2.84, 2.43, v)+.009*ss(.44, .89, v))/.075
    return v, w


def belly(s, a):
    f = ss(.875, .778, abs(np.arctan2(np.sin(a-.41), np.cos(a-.41))))
    t = (s-.018*np.cos(1.5*(a-.38)))/.063
    return f, t


def tubes(part, P, N):
    if part == 'spine':
        v, w = plating(P)
        line = np.minimum(np.abs((w+.5)%1-.5)*.078, np.abs(v-1.06)*.08)
        c = metal(N)
        c = mix(c, CHROME, .40*band(v-.44, .082, .26)+.49*band(v-2.53, .071, .154))
        c = mix(c, metal(N, True)*.76, ss(2.78, 2.85, v))
        c = mix(c, rgb(255, 185, 86), .7*band(v-2.84, .049, .022))
        c = mix(c, DARK, band(v-2.75, .040, .019))
        c = mix(c, DARK, band(v-2.04, .051, .030))
        c = mix(c, INK, .89*band(v-2.29, .072, .05)*band((w%1-.74)*.078, .006))
        return etched(c, line, .004)
    leg = part == 'leg'
    h = LEGS[int(P[:, 1].mean()<0)] if leg else NECK
    s, a = h.uv(P)
    t = scale_grid(s, a)
    c = metal(N, True)
    c = mix(c, rgb(255, 210, 71), .31*ss(.50, .99, t)*ss(.02, .97, N[:, 2]))
    c = mix(c, rgb(58, 29, 7), .27*ss(.10, -.78, N[:, 2]))
    if not leg:
        f, w = belly(s, a)
        green = mix(rgb(11, 60, 45), rgb(98, 173, 38), ss(-.59, .92, N[:, 2]+.42*N[:, 1]))
        back = abs(abs(a)-np.pi)
        green = mix(green, rgb(8, 127, 130), .81*ss(1.00, 1.34, back))
        green = mix(green, rgb(206, 246, 120), .68*band(back-.43, .21, .32)*ss(.26, .91, t))
        green = mix(green, rgb(142, 215, 75), .24*ss(.60, .96, t))
        green = mix(green, rgb(14, 83, 51), .59*band(back, .22, .46))
        c = mix(green, c, f)
        c = mix(c, rgb(255, 223, 84), .47*f*ss(.195, .446, s)*ss(.766, .591, s))
        c *= (1-.77*band(((w+.5)%1-.5)*.063, .004)*f)[:, None]
        t = t*(1-f)+f
    else:
        # 下面に丸みに沿う銅色の反射を残す。
        c = mix(c, rgb(143, 74, 7), .24*ss(-.44, -.87, N[:, 2]))
        c *= .93
    return c*(.42+.58*ss(.01, .53, t))[:, None]


def gold_head(P, N, C, noise):
    origin, R = DRAGON
    u, y, z = ((P-origin) @ R).T
    x = abs(u)
    c = metal(N, True)*.91
    # 角の節は根元で太く、先端で詰まる。頬と額には小さな鱗。
    horn = ss(.086, .136, z)*ss(-.060, -.014, y)
    t = z+.29*y+.19*x
    rings = abs(((t+.006+.33*t*t)/.054+.5)%1-.5)
    c = mix(c, rgb(255, 194, 62), .72*band(rings-.128, .047, .042)*horn)
    c = mix(c, rgb(74, 32, 4), .96*band(rings, .072, .045)*horn)
    # 金の頬に細かい鱗を沿わせ、角と眉の長い光沢を残す。
    g = np.minimum(abs(np.sin((z+y+x*.18)*152)), abs(np.sin((z-y+x*.42)*152)))
    c *= (1-.28*ss(.47, .09, g)*ss(.065, .019, z)*ss(-.210, -.140, y))[:,None]
    grain = noise(P*123)
    c *= (1+.36*(grain-.5)*(1-horn))[:, None]
    c = mix(c, rgb(68, 27, 3), .88*band(x-.023+.28*(y+.125), .0035)
            *ss(.047, .071, z)*ss(.010, -.042, y))
    # 眉の下の暗い眼窩、鼻孔の金の返し
    socket = np.hypot((y+.107)/.056, (z-.041-.32*(y+.107))/.026)
    c = mix(c, rgb(44, 13, 5), ss(1.24, .74, socket)*ss(.039, .062, x))
    nostril = np.hypot((y+.227+.54*(x-.032))/.011, (x-.036)/.015)
    c = mix(c, rgb(255, 207, 53), band(nostril-1.26, .26, .16)*ss(.014, .023, z))
    c = mix(c, rgb(42, 14, 2), ss(1.11, .67, nostril)*ss(.012, .024, z))
    # 深い口裂。上歯と下歯を半ピッチずらして並べる。
    lip = z+.046-.37*np.maximum(.0, y+.156)
    m = np.maximum(ss(.40, .10, C[:, 0]), band(lip, .016)*ss(-.087, -.136, y))
    c = mix(c, rgb(40, 6, 5), m)
    tooth = (.5-abs((y*48+.5*(lip<0)+.26)%1-.5))*.018
    c = mix(c, rgb(237, 212, 171), .94*m*ss(.018, .012, abs(lip))*ss(.014, .018, abs(lip)+tooth))
    return c


def steel_head(P, N):
    origin, R = MASK
    u, y, z = ((P-origin) @ R).T
    x = abs(u)
    c = metal(N)
    # 角、側頭部の排気口と後頭部の装甲。
    c = etched(c, np.where(z>.10, z-.146+.23*y, 1), .005)
    c = etched(c, np.where(z>.16, z-.209+.24*y, 1), .0035)
    c = mix(c, DARK, ss(.116, .123, x)*ss(.064, .023, z))
    c = mix(c, rgb(155, 155, 177), .62*ss(.122, .128, x)*band(z, .022)*band(y+.010, .030)
            *ss(.02, .90, np.cos(z*386)))
    back = etched(c, x-.049+.13*z)
    back = etched(back, z-.041)
    back = mix(back, DARK, band(x, .025)*band(z-.038, .042))
    back = mix(back, CHROME, band(x, .014)*band(z-.041, .033))
    back = etched(back, z+.038-.39*x)
    # V字眉に挟まれた額の赤い小窓
    face = etched(c, x-.003-.81*(z-.042), .004)
    flash = np.minimum(.089-z, z-.055-1.44*x)
    face = mix(face, INK, ss(-.011, -.006, flash))
    face = mix(face, rgb(253, 3, 12), ss(-.004, .001, flash))
    eye = np.hypot((x-.059)/.043, (z-.023-.58*(x-.059))/.026)
    face = mix(face, INK, ss(1.32, .74, eye)*ss(-.094, -.124, y))
    snout = etched(.77*c+.23*CHROME, z+.059-.21*x, .0038)
    snout = etched(snout, x-.038-.32*z, .0034)
    snout = mix(snout, INK, ss(-.203, -.220, y)*band(z+.024-.85*(x-.032), .005)*band(x-.033, .014))
    face = mix(face, snout, ss(-.153, -.164, y))
    return mix(face, back, ss(-.042, .008, y))


def eye_color(P):
    central = P[:, 0].max() < .20
    origin, R = MASK if central else DRAGON
    x, y, z = ((P-origin) @ R).T
    if central:
        a, b = abs(x)-.056, z-.023
        r = np.hypot(a/.036, (b-.44*a)/.024)
    else:
        a, b = y+.103, z-.04
        r = np.hypot(a/.043, (b-.39*a)/.020)
    c = mix(rgb(255, 0, 0), rgb(112, 0, 0), ss(.25, .91, r))
    c = mix(c, rgb(255, 229, 184), ss(.011, .002, np.hypot(a+.005, b-.004)))
    return mix(c, INK, ss(.83, 1.07, r))


def strut(P, N):
    links = TIPS-HUB
    # 各桁の軸方向と、刃の稜からの距離。
    i = np.argmax(unit(links) @ unit(P.mean(axis=0)-HUB))
    link = TIPS[i]-ROOTS[i]
    d = unit(link)
    t = ((P-ROOTS[i]) @ d)/np.linalg.norm(link)
    w = (P-ROOTS[i]) @ unit(np.cross(d, [0, -1, 0]))
    size = SPAR_SCALE[i]
    length, _, radii = zip(*SPAR_SECTIONS)
    width = np.interp(t, length, radii)
    f = w / (width*size)
    c = metal(N)
    c = mix(c, DARK, .68*ss(.17, .72, f))
    c = mix(c, CHROME, .68*band(f+.47, .135, .18))
    c = mix(c, INK, .84*ss(.71, .99, abs(f)))
    c = etched(c, (t-.807)*.6, .006)
    c = etched(c, (t-.509)*.6+.36*w, .004)
    slot = np.minimum(.011-abs(w), .069-abs((t-.304)*.59))
    c = mix(c, CHROME, ss(-.001, .008, slot)*.52)
    return etched(c, slot, .004)


def foot_color(part, P, N):
    root, d = CLAWS[int(P[:, 1].mean()<0)]
    q = P-root
    t = q @ d
    s = unit(np.cross(d, [0,-1,0]))
    w = abs(q @ s)
    h = q @ np.cross(s, d)
    c = metal(N)
    if part == 'exhaust':
        axis = unit(.66*d-.80*np.cross(s,d))
        delta = q - .170*d + .014*np.cross(s,d)
        v = delta @ axis
        r = np.linalg.norm(delta - v[:,None]*axis, axis=1)
        c *= (1-.59*ss(.02, .98, np.cos(v*415))*ss(.11, .074, v))[:, None]
        c = etched(c, v-.106, .004)
        c = mix(c, CHROME, .62*ss(.097, .121, v))
        return mix(c, INK, ss(.038, .028, r)*ss(.063, .092, v))
    if part == 'cuff':
        c = mix(c, CHROME, .55*band(w-.017, .004, .012))
        c = etched(c, t+.012, .005)
        c = etched(c, t-.084, .005)
        c = etched(c, t-.140, .005)
        c = mix(c, INK, .84*band(t-.022, .004))
        return rivet(c, np.hypot(t-.112, w), .016)
    if part == 'claw':
        ridge = np.interp(t, [.133, .196, .257, .292, .396], [.020, .073, .075, .057, .046])
        c = mix(c, rgb(38, 30, 41), ss(.008, -.013, w-ridge)*.67)
        c = mix(c, CHROME, band(w-ridge-.006, .003)*ss(.006, .016, abs(h))*.68)
        c = etched(c, t-.307, .004)
        return mix(c, INK, .65*ss(.010, .001, abs(h)))
    # 爪の光源の裏は、排気口と同じ黒い溝のある金属カバー
    red = mix(rgb(132, 0, 8), rgb(255, 0, 4), ss(.001, .019, h))
    red = mix(red, rgb(255, 200, 161), .92*band(w-.005, .003)*band(t-.251, .026))
    cap = c*(1-.50*ss(.04, .97, np.cos(t*422)))[:, None]
    cap = mix(cap, INK, band(t-.294, .010)*ss(.023, .015, w))
    c = mix(c, mix(cap, red, ss(-.007, .003, h)), ss(.204, .214, t))
    return etched(c, t-.203, .0035)


def paint(part, P, N, C, noise):
    x, _, z = P.T
    if part == 'hull':
        return hull_color(P, N)
    if part == 'port':
        return port_color(P, N)
    if part == 'reactor':
        return reactor(P, N)
    if part in ('leg', 'neck', 'spine'):
        return tubes(part, P, N)
    if part == 'dragon':
        return gold_head(P, N, C, noise)
    if part == 'mask':
        return steel_head(P, N)
    if part == 'eye':
        return eye_color(P)
    if part == 'spur':
        c = metal(N, True)
        if P[:,2].max()<1.32:
            g = scale_grid((z+x)*.60, (z-x)*18)
            c *= (.53+.47*ss(.1, .56, g))[:, None]
        return c
    if part == 'wire':
        return metal(N)*.38
    if part in ('cuff', 'claw', 'laser', 'exhaust'):
        return foot_color(part, P, N)
    if part == 'hinge':
        r = np.hypot(x-HUB[0], z-HUB[2])
        c = etched(metal(N), r-.083)
        c = etched(c, r-.046)
        return rivet(c, r, .028)
    if part == 'strut':
        return strut(P, N)
    if part == 'collar':
        c = metal(N)
        f = (P-[.168, -.046, 1.128]) @ unit(np.array([.59, -.17, .81]))
        return etched(c, np.where(x>.110, f-.022, z-1.174), .008)
    return metal(N)


def detail(part, HP, HN, Scales, noise):
    rough = {'leg': .39, 'neck': .41, 'eye': .19, 'dragon': .31,
             'reactor': .36, 'wire': .44, 'claw': .26}.get(part, .32)

    def surface(q):
        x, y, z = q.T
        h = z-Z
        v = np.zeros(len(q))
        if part in ('leg', 'neck'):
            hose = LEGS[int(HP[:, 1].mean()<0)] if part == 'leg' else NECK
            s, a = hose.uv(q)
            grid = scale_grid(s, a)
            # 菱形の鱗は縁を落として、丸みを持たせる。腹側は大きな横長の節。
            v = .0022*ss(0., .91, grid)
            if part == 'neck':
                front, t = belly(s, a)
                ridge = .0038*abs(np.sin(np.pi*t))**.63
                v = v*(1-front)+ridge*front
        elif part == 'spine':
            w, t = plating(q)
            v = -.004*band(((t+.5)%1-.5)*.078, .005, .005)
            v += .003*ss(2.67, 2.91, w) - .003*band(.08*(w-1.06), .004)
        elif part == 'reactor':
            r = np.hypot(x, h)
            v = .005*band(r-.115, .009, .006) - .006*band(r-.147, .008, .005)
            v += .002*band(np.maximum(x, abs(h))-.055, .007)
        elif part == 'hull':
            belt = h+.130-.033*ss(0., .31, x)*ss(.05, -.14, y)
            v = -.0035*band(belt, .005, .005)
            v -= .003*band(h+.223+.013*ss(0., .11, x), .005)
            v -= ss(.12, .21, -y)*(.004*band(face_plate(x,h), .006, .005)
                  + .004*band(shoulder(x,h), .005) + .003*band(lens(x, h), .006))
        elif part == 'port':
            p, d, _ = port_frame(HP)
            t = (q-p) @ unit(d)
            v = -.0011*np.cos(t*375)*band(t-.145, .040)
        elif part == 'dragon':
            v = .00085*noise(q*123)
        r = np.full(len(q), rough)
        if part == 'hull':
            r += .20*ss(.09, .21, -y)*ss(-.013, .004, lens(x, h))
        return v, np.ones(len(q)), np.full(len(q), .5), r
    return surface


def mesh_grid(P):
    x, _, z = P.T
    return np.minimum(abs(np.sin(129*(x+z))), abs(np.sin(129*(x-z))))


def paint_sheet(name, side, P, UV, base, noise):
    u, t = UV.T
    # 金網を押さえる金の帯。背側の上下の帯には赤い発光部を埋め込む。
    a = (P.mean(axis=0)-HUB)[2]
    top, lower = a>.098, a<-.065
    c = mix(rgb(105, 60, 1), rgb(255, 241, 197), ss(.378, .748, mesh_grid(P)))
    edge = u*t*(.64 if top else .89)
    frame = mix(rgb(105, 52, 0), rgb(211, 131, 17), .55+.44*np.cos(39*edge))
    c = mix(c, frame, ss(.193, .163, edge))
    c = mix(c, rgb(71, 32, 2), band(edge-.17, .012, .009))
    if side == 'out' and (top or lower):
        led = np.minimum(.033-abs(edge-.123), .075-abs(t-.807))
        c = mix(c, rgb(58, 10, 6), ss(-.02, -.005, led))
        c = mix(c, rgb(251, 5, 11), ss(-.005, .008, led))
        c = mix(c, rgb(255, 198, 156), .84*ss(.011, .039, led))
    hem = 1.-t-SCALLOPS[0 if top else 2 if lower else 1]*np.sin(np.pi*u)
    c = mix(c, rgb(239, 151, 12), ss(.036, .017, hem))
    c = mix(c, rgb(59, 29, 3), ss(.014, 0, hem))
    return c, lambda q: .0011*(1.-mesh_grid(q)), np.full(len(P), .52)
