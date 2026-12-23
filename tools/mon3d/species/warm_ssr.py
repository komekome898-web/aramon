"""超特急ワームライナー。くさび形の先頭車、重なる車体の甲、尾の機関部。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from sculpt import Part, rot, smoothstep as ss
from warm import BONES, BONE_R, MOTION, TRUNK, Loft, subdivide, mix, band

NAME = 'warm_ssr'
CRISP = True
EXTRA = {'glow': .56, 'dim': .42, 'bound': 1.89}
SHADE = (.64, .64, .68)
PALETTE = {
    'skin': (163, 52, 46), 'rim': (201, 78, 62), 'deep': (88, 23, 25),
    'white': (211, 213, 214), 'pearl': (232, 232, 235), 'grey': (151, 158, 166),
    'ink': (25, 24, 27), 'iron': (62, 70, 78), 'steel': (113, 123, 135),
    'night': (35, 40, 47), 'blue': (37, 66, 112), 'lamp': (80, 255, 123),
    'amber': (212, 112, 26), 'glass': (124, 13, 16),
}
TEXEL = {'body': 1.1, 'head': 1.37, 'jaw': .97, 'mask': 1.68, 'eyes': 1.93,
         'badges': 2.15, 'hitch': 1.45,
         'bumper': 1.35, 'feet': .57, 'claw': 1.15, 'cowling': 1.02, 'intake': 1.,
         'horn': 1.05, 'rear': 1.75, 'ports': 1.94, 'stinger': 1.42}
COL = {key: np.array(rgb)/255 for key, rgb in PALETTE.items()}


def rgb(r, g, b):
    return np.array([r, g, b])/255


def profile(controls, steps=5):
    points = np.asarray(controls)
    return PchipInterpolator(np.arange(len(points)), points)(
        np.linspace(0, len(points)-1, (len(points)-1)*steps+1))


def signed_pow(x, power):
    return np.sign(x)*np.abs(x)**power


# 曲面に沿って閉じた断面を送る。左右一対の部品と、非対称な排気管・尾角に使う。
class Sweep(Part):
    def __init__(self, name, shells, tris, bone, only=False):
        super().__init__(name, voxel=.001, tris=tris, bone=bone, only=only)
        self.shells = shells

    def mesh(self, half):
        vertices, faces = [], []
        offset = 0
        for shell in self.shells:
            m, n, _ = shell.shape
            # 始端と終端は各一点に集めて閉じる
            a = np.arange((m-2)*n).reshape(m-2, n)+1
            b = np.roll(a, -1, axis=1)
            i, j = a[:-1].ravel(), b[:-1].ravel()
            faces.append(offset+np.vstack([np.c_[i, j, i+n], np.c_[j, j+n, i+n],
                                            np.c_[a[0], a[0]*0, b[0]],
                                            np.c_[a[-1], b[-1], a[-1]*0+a.size+1]]))
            vertices.append(np.vstack([shell[0].mean(0), shell[1:-1].reshape(-1, 3),
                                        shell[-1].mean(0)]))
            offset += a.size+2
        return np.vstack(vertices), np.vstack(faces)

    material_weights = Loft.material_weights


def spin(centre, frame, meridian, n=76, power=1.):
    """軸方向の位置と半径を指定して、座金・レンズ・筒の断面を回転。"""
    h, r = profile(meridian).T
    a = np.arange(n)*(2*np.pi/n)
    u, v = signed_pow(np.cos(a), power), signed_pow(np.sin(a), power)
    return np.stack([np.outer(r, u), np.outer(r, v), np.broadcast_to(h[:, None], (len(r), n))],
                    axis=2) @ frame.T + centre


# 背甲。上から左右の肩、低く張り出した裾を通り、腹側まで回り込む断面。
RIBS = np.array([-.58, -.32, -.09, .145, .372, .585, .777, .936, 1.068, 1.172])
HALF = PchipInterpolator(RIBS, [.42, .529, .573, .625, .695, .775, .845, .852, .728, .53])
TOP = PchipInterpolator(RIBS, [.91, 1.241, 1.318, 1.354, 1.382, 1.341, 1.197, 1.024, .876, .697])
ROLL = PchipInterpolator([0, .08, .27, .80, .90, .95, 1], [0, .37, .58, .98, 1, .85, 0])
SECTION = [
    (0, 1), (.12, .989), (.31, .957), (.48, .885), (.70, .716),
    (.892, .548), (.987, .424), (1, .33), (.97, .20), (.922, .081),
    (.858, .022), (.758, .004), (.5, 0), (0, 0),
]


def sweep(x):
    return .046*x+.079*x*x


def carapace():
    r, h = profile(SECTION, 8).T
    flank = ss(.05, .52, r)*ss(.0, .22, h)
    plates = []

    def row(y, relief):
        w, top = HALF(y), TOP(y)
        # 尾に近い甲ほど肩を持ち上げ、裾を左右へ広げる。
        x = r*(w+.041*relief*ss(.001, .154, h))
        z = .071+(top-.071)*h+.042*relief*h
        # 中央の稜から裾へ落とす。最後の二段は放熱グリルの奥に収める。
        rise = .087*ss(.42, .854, y)*ss(1.143, .946, y)
        z += (rise*ss(.26, .76, r) - .142*ss(.755, -.04, y))*flank
        z -= .026*ss(.04, .42, r)*ss(.796, .424, r)*ss(.35, .841, y)
        x += .045*ss(.41, .818, y)*ss(.95, .732, h)*ss(.437, .663, h)*ss(0, .68, r)
        x -= .039*ss(.39, .74, r)*ss(.42, .73, h)*ss(.945, .659, y)
        x -= .023*ss(.19, .024, h)*ss(.526, .814, y)*r
        z += .043*ss(.72, 1.23, y)*(1-h)
        return np.stack([x, y+sweep(x), z], 1)

    for pole, dist, start in ((RIBS[0], -.247, True), (RIBS[-1], .058, False)):
        v = row(pole, 0)
        for t in np.linspace(np.pi/2, 0, 15, endpoint=False) if start else np.linspace(0, np.pi/2, 13):
            x = v[:, 0]*np.cos(t)
            z = .43+(v[:, 2]-.43)*np.cos(t)
            plates.append(np.stack([x, pole+dist*np.sin(t)+sweep(x), z], 1))
        if start:
            for a, b in zip(RIBS, RIBS[1:]):
                for t in np.arange(28)/28:
                    plates.append(row(a+(b-a)*t, ROLL(t)))
    body = Loft('body', plates, 2210)
    body.bones = TRUNK
    return body


# かみ合わせの個々の山と谷。奥の口蓋を暗く、可動する下あごを別の立体に。
BITE = np.array([0, .106, .145, .190, .296, .353, .388, .432, .484, .532, .565, .621, .676])
EDGE = [.258, .296, .271, .302, .318, .337, .293, .365, .397, .402, .451, .462, .469]
JAW = [.259, .277, .281, .288, .314, .334, .296, .364, .396, .401, .453, .461, .469]
ROOF = [
    # 高さ、半幅、正面の位置、後ろの位置
    (.508, .687, -1.224, -.085), (.613, .692, -1.201, -.061),
    (.714, .664, -1.161, -.043), (.798, .627, -1.119, -.039),
    (.86, .601, -1.081, -.025), (.975, .502, -1.015, -.004),
    (1.091, .394, -.886, .018), (1.183, .321, -.748, .026),
    (1.267, .237, -.613, .023), (1.353, .155, -.479, .003),
    (1.383, .087, -.359, -.089), (1.39, .001, -.23, -.23)
]


def face():
    a = subdivide(np.r_[np.arcsin((BITE/.676)**1.25), np.linspace(np.pi/2, np.pi, 11)[1:]], 9)
    sn, cs = np.sin(a)**.8, signed_pow(np.cos(a), .8)
    def ring(w, tip, back, z):
        return np.stack([w*sn, (tip+back)/2+(tip-back)*cs/2, np.broadcast_to(z, sn.shape)], 1)

    top = np.where(cs > 0, np.interp(.676*sn, BITE, EDGE), EDGE[-1])
    low = np.where(cs > 0, np.interp(.676*sn, BITE, JAW), JAW[-1])
    h = [ring(.001, -.722, -.722, .374), ring(.378, -1.010, -.421, .342),
         ring(.596, -1.146, -.208, .5*top+.174), ring(.648, -1.184, -.139, low+.006),
         ring(.666, -1.203, -.124, top+.004), ring(.676, -1.215, -.117, top),
         ring(.681, -1.222, -.106, top+.018), ring(.685, -1.225, -.093, .5*top+.26)]
    for z, w, tip, back in profile(ROOF):
        v = ring(w, tip, back, z)
        # ヘッドライトの奥に落ちるくぼみと、ひさしの張り出し。
        orb = ((v[:, 0]-.44)/.126)**2+((z-.781)/.113)**2
        v[:, 1] += (.064*ss(1.39, .61, orb)-.025*ss(.48, .94, orb)*ss(2.02, 1.19, orb))*(cs>0)
        h.append(v)
    j = [ring(.001, -.78, -.78, .069), ring(.276, -1.038, -.534, .078),
         ring(.468, -1.155, -.336, .128), ring(.553, -1.172, -.249, .18+.02*sn),
         ring(.597, -1.194, -.188, .214+.064*sn**2),
         ring(.648, -1.209, -.145, .68*low+.065), ring(.675, -1.212, -.121, low-.009),
         ring(.673, -1.213, -.125, low+.004), ring(.632, -1.165, -.165, low+.010),
         ring(.57, -1.119, -.238, .49*low+.17), ring(.394, -1., -.39, .319),
         ring(.001, -.696, -.696, .341)]
    return Loft('head', h, 1160, 'head'), Loft('jaw', j, 418, 'jaw')


# 先頭車のくさび形の額。正面は緩い折れ面、外側の稜で急に折り返す。
MASK = [
    (.542, .001, -1.14, -1.14), (.556, .165, -1.276, -1.07),
    (.587, .222, -1.33, -1.03), (.617, .247, -1.338, -.97),
    (.66, .261, -1.33, -.819), (.838, .310, -1.223, -.483),
    (1.010, .318, -1.113, -.317), (1.153, .310, -.967, -.218),
    (1.222, .297, -.858, -.179), (1.275, .263, -.778, -.123),
    (1.328, .182, -.665, -.074), (1.372, .134, -.542, -.061),
    (1.401, .095, -.411, -.096), (1.410, .001, -.235, -.235),
]
MASK_W = PchipInterpolator(np.array(MASK)[:, 0], np.array(MASK)[:, 1])


def shield():
    arc, inset = profile([(0, 0), (.28, .026), (.615, .092), (.872, .166), (.914, .188),
                          (.968, .273), (1, .456), (.946, .697), (.68, .923), (0, 1)], 12).T
    rings = []
    for z, w, front, back in profile(MASK):
        x = w*arc
        y = front+(back-front)*inset
        y -= .012*ss(.012, .002, mask_edge(x, z))*ss(.44, .18, inset)
        rings.append(np.stack([x, y, z+.033*arc*ss(.756, .568, z)*ss(.54, .573, z)], 1))
    return Loft('mask', rings, 662, 'head')


def bumper():
    a = np.linspace(0, np.pi, 86)
    rows = []
    for z, w, tip, back in profile([(.355, .001, -1.18, -1.18), (.364, .154, -1.275, -1.094),
                                    (.395, .223, -1.304, -1.04), (.469, .307, -1.307, -.978),
                                    (.563, .373, -1.28, -.958), (.628, .394, -1.241, -.884),
                                    (.668, .276, -1.163, -.870), (.680, .001, -1., -1.)]):
        x = w*np.sin(a)**.74
        y = (tip+back)/2+(tip-back)*signed_pow(np.cos(a), .74)/2
        rows.append(np.stack([x, y, z+.076*(x/.39)**2], 1))
    return Loft('bumper', rows, 286, 'head')


EYE = np.array([.435, -.967, .785])
EFRAME = rot(71, 0, 30)
AUX = np.array([.608, -.974, .619])
AFRAME = rot(68, 0, 43)


def lenses():
    eye = spin(EYE, EFRAME, [(-.091, 0), (-.057, .097), (.012, .108), (.038, .114),
                              (.053, .102), (.048, .090), (.022, .083), (.027, .071),
                              (.048, .050), (.055, 0)])
    small = spin(AUX, AFRAME, [(-.069, 0), (-.023, .053), (.026, .054), (.035, .042),
                               (.032, .035), (.039, 0)], n=52)
    return Sweep('eyes', [eye, small], 510, 'head')


def badge_frame(side):
    return np.array([side*.507, -1.094, .541]), rot(82, 0, side*38)


def badges():
    # 頬の外板は青い格子と車章で左右の意匠が異なる。
    stamps = []
    for side in (-1, 1):
        center, frame = badge_frame(side)
        q = spin([0, 0, 0], np.eye(3), [(-.026, 0), (-.016, .100), (.005, .1),
                                        (.014, .09), (.016, 0)], n=56, power=.28)
        q[:, :, 1] = q[:, :, 1]*.51+.074*side*q[:, :, 0]
        q[:, :, 2] -= 1.21*q[:, :, 0]**2
        stamps.append(q @ frame.T + center)
    return Sweep('badges', stamps, 108, 'head', only=True)


def blades():
    # 二枚の刃はそれぞれの曲率に沿って細く絞り、外側に鎬を残す。
    def path(control, power):
        x, y, z, w, depth = profile(control, 8).T
        dx, dz = np.gradient(x), np.gradient(z)
        norm = np.hypot(dx, dz)
        a = np.linspace(0, 2*np.pi, 68, endpoint=False)
        edge, breadth = signed_pow(np.cos(a), power), signed_pow(np.sin(a), power)
        return np.stack([x[:, None]+np.outer(w*dz/norm, edge), y[:, None]+np.outer(depth, breadth),
                         z[:, None]-np.outer(w*dx/norm, edge)], 2)

    outer = path([(.602, -.699, .472, 0, 0), (.687, -.787, .467, .099, .103),
                  (.772, -.916, .46, .097, .105), (.809, -1.037, .397, .081, .082),
                  (.798, -1.118, .335, .067, .061), (.725, -1.208, .275, .037, .031),
                  (.614, -1.286, .223, 0, 0)], .59)
    inner = path([(.572, -.816, .417, 0, 0), (.654, -.95, .421, .066, .082),
                  (.692, -1.079, .382, .052, .055), (.692, -1.152, .341, .031, .035),
                  (.662, -1.212, .292, 0, 0)], .86)
    return Sweep('claw', [outer, inner], 734, 'claw')


POD = [.852, -.694, .449]
POD_FRAME = rot(105, 0, 25)
INTAKE = [.668, -.544, .659]
INTAKE_FRAME = rot(22, 17, 0)


def cowling():
    # 外側の白いフェアリング。前端は内側に巻き込む。
    shell = spin(POD, POD_FRAME,
                 [(-.314, 0), (-.211, .122), (-.077, .159), (.05, .139), (.148, .109),
                  (.169, .099), (.164, .083), (.067, .073), (.043, 0)])
    vent = spin(INTAKE, INTAKE_FRAME,
                [(-.147, 0), (-.097, .066), (.038, .090), (.052, .085),
                 (.051, .067), (.031, .061), (.018, 0)], n=48)
    return (Sweep('cowling', [shell], 288, 'head'),
            Sweep('intake', [vent], 152, 'head'))


def feet():
    p = Part('feet', voxel=.011, tris=372)
    p.bones = TRUNK
    for x, y in ((.418, -.42), (.486, -.125), (.544, .199), (.603, .507), (.638, .84)):
        p.cone((x, y, .192), (x+.02, y-.022, .067), .116, .066, k=.01, mirror=True)
    return p


def horn():
    # 甲板に埋め込んだ赤い台座から銀色の長い角へ。
    a = np.linspace(0, np.pi, 58)
    rows = []
    for z, r, y in profile([(1.004, .001, .735), (1.108, .133, .742), (1.194, .135, .742),
                            (1.232, .123, .742), (1.251, .105, .742), (1.264, .084, .742),
                            (1.453, .051, .714), (1.625, .026, .692), (1.743, 0, .683)]):
        zh = z+.43*r*ss(1.31, 1.2, z)*np.cos(a)
        rows.append(np.stack([r*np.sin(a), y-r*np.cos(a), zh], 1))
    p = Loft('horn', rows, 248, 'hips')
    return p


# 機関室。赤い外枠のついた白い側板を前に出し、中央の黒い隔壁を一段奥に置く。
REAR = [
    (.098, .001, 1.196, 1.196), (.104, .367, 1.383, 1.012),
    (.159, .487, 1.397, .969), (.307, .548, 1.414, .946),
    (.361, .552, 1.427, .932), (.408, .553, 1.417, .941),
    (.456, .55, 1.422, .952), (.624, .539, 1.395, .968),
    (.777, .510, 1.333, .981), (.831, .483, 1.298, .987),
    (.858, .423, 1.248, .998), (.881, .282, 1.202, 1.036),
    (.892, .001, 1.122, 1.122)
]


def bay_width(z):
    return np.interp(z, [.396, .458, .644, .697, .829, .873], [.205, .272, .272, .313, .332, .333])


def rear():
    rings = []
    arc, depth = profile([(0, 0), (.61, .03), (.91, .148), (.996, .40), (1, .734),
                          (.98, .845), (.918, .915), (.854, .949), (.71, .983),
                          (.46, .994), (0, 1)], 14).T
    for z, w, surface, front in profile(REAR, 7):
        x = arc*w
        y = front+(surface-front)*depth
        d = x-bay_width(z)
        rim = np.minimum(w-x, np.abs(d))
        y += ss(.77, .95, depth)*ss(.881, .806, z) * (
            .025*ss(.068, .024, rim)*ss(.35, .40, z) -
            .094*ss(.0, -.021, d)*ss(.39, .426, z) +
            .013*ss(.327, .311, z)*ss(.129, .146, z))
        rings.append(np.stack([x, y, np.full_like(x, z)], 1))
    return Loft('rear', rings, 842, 'tail2')


# 軸が後ろを向いた三つの筒。背面から見て左の銅色の排気口と、小さな二つの継手。
PORTS = [(.17, 1.337, .542, .090), (-.006, 1.319, .643, .087), (.111, 1.314, .661, .047)]
STING_X = -.166


def engine():
    pipes = []
    for x, y, z, r in PORTS:
        m = np.array([(-1.04, 0), (-.76, .991), (.36, 1), (.61, .93),
                      (.67, .795), (.52, .707), (.11, .62), (.04, 0)])*r
        pipes.append(spin([x, y, z], rot(-90), m, n=62))
    return Sweep('ports', pipes, 350, 'tail2', only=True)


STING = [(.322, 1.342, 0), (.362, 1.374, .126), (.426, 1.392, .182),
         (.497, 1.428, .171), (.522, 1.434, .145), (.595, 1.477, .123),
         (.707, 1.513, .078), (.724, 1.521, .058), (.822, 1.548, .038),
         (.966, 1.58, 0)]


def stinger():
    a = np.linspace(0, 2*np.pi, 76, endpoint=False)
    rows = []
    for z, y, r in profile(STING, 6):
        # 根元の鋼板は縦長の楕円、先端は硬い円錐。
        depth = 1+.20*ss(.75, .47, z)
        rows.append(np.stack([STING_X+r*np.cos(a), y+r*depth*np.sin(a),
                              z-.049*np.sin(a)*ss(.74, .49, z)*ss(.321, .385, z)], 1))
    return Sweep('stinger', [np.array(rows)], 338, 'tail2', only=True)


def hitch():
    block = spin([0, 1.384, .151], rot(-90), [(-.046, 0), (-.041, .072), (.063, .073),
                 (.077, .065), (.077, .043), (.047, .041), (.046, 0)], power=.26)
    block[:, :, 2] = .151+.84*(block[:, :, 2]-.151)
    pin = spin([.016, 1.44, .122], rot(-90), [(-.036, 0), (-.019, .024), (.037, .023),
               (.046, .018), (.046, 0)], n=48, power=.28)
    pin[:, :, 2] = .122+1.55*(pin[:, :, 2]-.122)
    return Sweep('hitch', [block, pin], 142, 'tail2', only=True)


def parts():
    head, jaw = face()
    return [carapace(), head, jaw, shield(), bumper(), lenses(), badges(), blades(), *cowling(),
            feet(), horn(), rear(), engine(), stinger(), hitch()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def oval(x, z, cx, cz, w, h, slope=0):
    return np.hypot((x-cx)/w, (z-cz-slope*(x-cx))/h)


def stroke(x, z, path):
    """折れ線までの距離。溝、塗装の縁、金属のハイライトに使う。"""
    d = np.full(len(x), 10.)
    for (a, b), (c, e) in zip(path, path[1:]):
        u, v = c-a, e-b
        t = np.clip(((x-a)*u+(z-b)*v)/(u*u+v*v), 0, 1)
        d = np.minimum(d, (x-a-u*t)**2+(z-b-v*t)**2)
    return np.sqrt(d)


def panel(x, z, cx, cz, w, h, bevel=.006, tilt=0):
    u = np.abs(x-cx)-w+bevel
    v = np.abs(z-cz-tilt*(x-cx))-h+bevel
    return np.minimum(np.maximum(u, v), 0)+np.hypot(np.maximum(u, 0), np.maximum(v, 0))-bevel


def fastener(C, u, v, r=.011):
    d = np.hypot(u, v)
    C = mix(C, COL['ink'], .9*ss(r+.003, r-.001, d))
    C = mix(C, COL['steel'], ss(.77*r, .5*r, d))
    return mix(C, COL['pearl'], .82*ss(.53*r, .24*r, np.hypot(u+.31*r, v-.25*r)))


def crest(C, u, v, k):
    """中央の節を挟んで四つの履帯が並ぶ青い車章。"""
    u, v = np.abs(u)/k, np.abs(v)/k
    d = np.minimum(panel(u, v, .039, .031, .018, .026), panel(u, v, 0, 0, .018, .027))
    C = mix(C, COL['blue'], ss(.002, -.001, d))
    offset = np.where(u>.02, v-.031, v)
    return mix(C, COL['white'], .83*ss(-.002, -.005, d)*band((offset+.0065) % .013-.0065,
                                                              .0034, .0013))


def plates(x, y, z):
    """山形の稜を回る帯。前後の段差と、周方向の継ぎ目は別に割り付ける。"""
    u = y-sweep(x)
    q = np.interp(u, RIBS, np.arange(len(RIBS)))
    f, i = q % 1, np.floor(q)
    a = np.arctan2(x, z-.413)
    d = x-.363+.066*ss(.57, -.08, u)+.047*ss(.62, 1.016, u)
    d = np.where(a<1.33, d, 1.)
    side = (a-.843-.1*ss(.481, .875, u)-.035*(i % 2))*.644
    side = np.where(i>=7, side-.074, side)
    sill = z-.349-.063*(f-.5)-.029*(i % 2)
    groove = np.minimum(np.minimum(np.abs(side), np.abs(d)), np.abs(sill))
    return u, f, i, d, side, sill, groove


def shell_paint(x, y, z, N):
    u, f, i, d, side, sill, groove = plates(x, y, z)
    white = ((d > 0) & (side < 0)) | ((i == 6) & (f < .63) & (side < 0))
    white |= ((i == 5) | (i == 6)) & (side > .146) & (sill < .173)
    white = np.where(sill < 0, (i == 6) | (i == 7), white)
    red = mix(rgb(116, 35, 33), rgb(164, 51, 45), .17+.77*ss(.17, .886, z))
    red = mix(red, COL['rim'], .28*ss(.137, .76, f)*ss(.396, .986, z))
    C = mix(red, mix(COL['grey'], COL['white'], ss(.242, .898, z)), white)
    # 首の奥へ続く最初の二段はひさしと同じ青墨色。
    neck = ss(.383, .316, u-.285*ss(.4, .749, x))
    C = mix(C, COL['iron'], neck)
    C = mix(C, COL['night'], .76*ss(.854, .348, u)*ss(.087, -.451, N[:, 1]))
    C = mix(C, COL['ink'], .29*ss(.28, .035, f))
    C = mix(C, COL['deep'], .37*ss(.843, .96, f)*(~white))
    C = mix(C, COL['pearl'], .33*band(f-.798, .035, .02))
    C = mix(C, COL['pearl'], .36*band(groove-.014, .004))
    C = mix(C, COL['ink'], .91*band(groove, .006, .003))
    # 各段の継ぎ目には両側から鋲を打つ。
    C = fastener(C, np.minimum(np.abs(np.abs(d)-.032), np.abs(side+.034)), (f-.67)*.174, .0115)
    C = fastener(C, side-.032, (f-.24)*.174, .0105)
    C = mix(C, COL['ink'], .90*ss(.056, .016, np.minimum(f, 1-f)))
    belly = ss(.126, .091, z-.055*ss(.787, 1.21, u))
    return mix(C, COL['night'], belly)


def head_paint(x, y, z, N):
    face = mix(rgb(99, 104, 113), rgb(195, 198, 203), .22+.74*ss(.283, .647, z))
    shadow = ss(.442, .195, x)*ss(.292, .435, z)*ss(.68, .552, z)
    face = mix(face, rgb(60, 62, 66), .75*shadow)
    gap = z-np.interp(x, BITE, EDGE)
    face = mix(face, COL['ink'], .97*ss(.022, .013, gap))
    face = mix(face, COL['night'], ss(.371, .305, z)*ss(-1.17, -1.14, y))
    brow = .668+.166*ss(.317, .545, x)-.046*ss(.532, .629, x)
    dark = mix(COL['night'], COL['iron'], ss(.69, 1., z))
    # ひさしの縁は顔から横へ折れ、後方の甲へつながる。
    stripe = y+.747-.88*(z-.84)
    dark = mix(dark, COL['ink'], .91*band(stripe+.046, .007))
    dark = mix(dark, COL['skin'], ss(-.045, -.035, stripe))
    dark = mix(dark, COL['white'], ss(.004, .012, stripe))
    dark = mix(dark, COL['night'], ss(.184, .194, stripe))
    dark = mix(dark, COL['night'], ss(1.255, 1.266, z+.12*x))
    dark = mix(dark, COL['steel'], .72*band(stripe-.211, .006))
    dark = mix(dark, COL['iron'], .77*band(z+.27*y-.765, .005)*ss(-.02, .025, stripe))
    dark = mix(dark, COL['ink'], .90*band(z-brow, .009))
    dark = mix(dark, COL['steel'], .54*band(z-brow-.026, .004))
    slit = panel(x, z, .373, .956, .047, .015, .012, -.29)
    fore = ss(-.595, -.879, y)
    dark = mix(dark, COL['steel'], .72*band(slit-.012, .005)*fore)
    dark = mix(dark, COL['ink'], ss(.009, .001, slit)*fore)
    dark = mix(dark, COL['lamp'], ss(-.003, -.009, slit)*fore)
    face = mix(face, dark, ss(-.006, .001, z-brow))
    eye = oval(x, z, .453, .782, .116, .117, -.19)
    face = mix(face, COL['iron'], .89*band(eye-1.08, .036, .012)*ss(-.66, -.76, y))
    face = mix(face, rgb(13, 18, 21), ss(1.10, 1.025, eye)*ss(-.66, -.76, y))
    # 頬の白い銘板と顎へ回り込む赤・青のライン。
    check = ss(-.61, -.816, y)
    line = np.interp(x, [.384, .416, .463, .512, .593, .68], [.307, .364, .416, .45, .473, .545])
    face = mix(face, COL['skin'], band(z-line, .014)*ss(.373, .39, x)*check)
    face = mix(face, COL['blue'], band(z-line+.029, .016)*ss(.397, .418, x)*check)
    face = mix(face, COL['iron'], .61*ss(.01, -.012, panel(x, z, .516, .526, .091, .061, .011, .09))*check)
    seam = stroke(x, z, [(.339, .346), (.352, .445), (.411, .475), (.427, .544), (.407, .626)])
    face = mix(face, COL['iron'], .79*band(seam, .0045)*check)
    bevel = stroke(x, z, [(.412, .425), (.4, .382), (.431, .403), (.442, .448)])
    face = mix(face, COL['iron'], .72*band(bevel, .0035)*check)
    # 頬の二本の小溝と、ライトの下へ回り込む縁。
    slots = np.minimum(np.abs(z-.474-.51*(x-.386)), np.abs(z-.459-.51*(x-.386)))
    face = mix(face, COL['iron'], .84*band(slots, .003)*band(x-.385, .018)*check)
    face = mix(face, COL['iron'], .60*band(oval(x, z, .595, .621, .097, .086)-1,
                                            .04, .019)*ss(.608, .553, z)*check)
    return face


def badge_paint(P):
    C = np.zeros_like(P)
    for side in (-1, 1):
        m = side*P[:, 0]>0
        center, frame = badge_frame(side)
        u, v, h = ((P[m]-center) @ frame).T
        base = mix(COL['steel'], COL['white'], ss(.001, .012, h+1.21*u*u))
        if side == -1:
            grid = np.maximum(np.abs((u+.013) % .026-.013)-.010,
                              np.abs(v % .019-.0095)-.008)
            C[m] = mix(base, COL['blue'], ss(.002, 0, grid)*band(u, .038)*band(v, .037))
        else:
            base = mix(base, COL['blue'], band(v, .005)*ss(.081, .078, np.abs(u)))
            C[m] = crest(base, u, v, .72)
    return C


def mask_edge(x, z):
    return x-.063-.193*np.clip((z-.63)/.63, 0, 1)**2.52


def engravings(x, z):
    # 側板を彫った四段の刻印。額の反りに沿わせる。
    u = x+.015*ss(.913, .65, z)
    return np.minimum.reduce([
        stroke(u, z, [(.222, 1.125), (.195, 1.133), (.207, 1.165), (.248, 1.176), (.249, 1.154)]),
        stroke(u, z, [(.157, 1.021), (.171, 1.052), (.234, 1.068), (.246, 1.098)]),
        stroke(u, z, [(.165, 1.076), (.178, 1.089), (.218, 1.096)]),
        stroke(u, z, [(.137, .909), (.143, .96), (.176, .975), (.169, .929), (.137, .909)]),
        stroke(u, z, [(.21, .997), (.201, .942), (.237, .958), (.226, .978)]),
        stroke(u, z, [(.098, .703), (.108, .82), (.137, .830), (.131, .79), (.183, .787),
                      (.20, .844), (.222, .81), (.21, .74), (.146, .746), (.137, .711)]),
        stroke(u, z, [(.147, .811), (.159, .858), (.189, .854), (.176, .81)])
    ])


def mask_paint(x, y, z, N):
    w = np.maximum(.04, MASK_W(np.clip(z, .553, 1.401)))
    edge = mask_edge(x, z)
    rim = x-.89*w
    red = mix(rgb(79, 41, 47), rgb(153, 74, 72), .05+.76*ss(.01, .291, x)*ss(1.24, .714, z))
    red = mix(red, rgb(71, 20, 20), ss(-.006, .009, rim))
    red = mix(red, rgb(203, 95, 89), .70*band(rim+.011, .004))
    red = mix(red, COL['ink'], .90*band(rim, .006))
    cuts = engravings(x, z)
    red = mix(red, rgb(171, 85, 78), .43*band(cuts-.008, .004))
    red = mix(red, rgb(65, 17, 22), .79*band(cuts, .005))
    center = mix(rgb(37, 44, 52), rgb(66, 74, 87), .16+.81*ss(.55, 1., z))
    center = mix(center, COL['steel'], .46*band(edge+.015, .0045))
    C = mix(red, center, ss(.004, -.004, edge))
    C = mix(C, COL['ink'], .97*band(edge, .007))
    # 上縁の黒い庇、その前から細く絞られる銀の紋。
    peak = z+.36*x
    C = mix(C, COL['night'], ss(1.321, 1.333, peak))
    C = mix(C, rgb(12, 14, 19), .94*band(peak-1.324, .008))
    C = mix(C, COL['steel'], .49*band(peak-1.341, .005))
    path = [(.171, 1.266), (.095, 1.204), (.095, 1.13), (.076, 1.116), (.043, 1.108),
            (.043, 1.08), (0, 1.065)]
    line = stroke(x, z, path)
    silver = rgb(151, 164, 180)
    C = mix(C, COL['ink'], .95*band(line, .017))
    C = mix(C, silver, band(line, .010))
    seam = stroke(x, z, [(0, 1.25), (.07, 1.245), (.072, 1.155), (.175, 1.145)])
    C = mix(C, rgb(20, 16, 21), band(seam, .006))
    slant = stroke(x, z, [(.09, 1.061), (.073, 1.05), (.059, 1.005)])
    C = mix(C, COL['ink'], .85*band(slant, .007))
    sigil = stroke(x, z, [(.034, .952), (.038, 1.004), (0, 1.032)])
    C = mix(C, COL['ink'], band(sigil, .023))
    C = mix(C, silver, band(sigil, .015))
    chevron = np.maximum(np.abs(z-.88-.96*x)-.023, x-.029)
    C = mix(C, COL['ink'], ss(.01, .005, chevron))
    C = mix(C, silver, ss(.004, -.002, chevron))
    plate = panel(x, z, 0, .777, .034-.13*np.maximum(.781-z, 0), .049, .012)
    C = mix(C, COL['ink'], ss(.012, .005, plate))
    C = mix(C, COL['steel'], band(plate+.002, .004))
    C = mix(C, COL['iron'], ss(-.005, -.01, plate))
    diode = oval(x, z, 0, 1.158, .025, .012)
    C = mix(C, COL['ink'], ss(1.53, 1.32, diode))
    C = mix(C, COL['lamp'], ss(1.04, .84, diode))
    cap = panel(x, z+.21*x, 0, 1.37, .10, .015)
    C = mix(C, COL['steel'], ss(.003, 0, cap))
    C = mix(C, silver, band(cap+.005, .0025))
    tab = panel(x, z, 0, 1.301, .019, .057, .016)
    C = mix(C, COL['ink'], ss(.012, .008, tab))
    C = mix(C, COL['iron'], ss(.003, -.002, tab))
    C = mix(C, COL['steel'], .73*band(x, .004)*ss(.001, -.005, tab))
    lip = z-.19*x
    C = mix(C, rgb(59, 17, 18), ss(.637, .622, lip))
    C = mix(C, COL['ink'], .84*band(lip-.628, .006))
    C = mix(C, rgb(13, 15, 18), ss(.589, .567, lip))
    return mix(C, COL['night'], ss(-.609, -.415, y)*ss(1.355, 1.294, z))


def eyes_paint(P):
    C = np.zeros_like(P)
    for j, (center, frame) in enumerate([(EYE, EFRAME), (AUX, AFRAME)]):
        m = (P[:, 2] < .690) & (P[:, 0] > .536)
        if not j:
            m = ~m
        u, v, _ = ((P[m]-center) @ frame).T
        r = np.hypot(u, v)
        if not j:
            d = v-.57*u+.008
            r = np.hypot(u+.011, v)
            c = mix(rgb(8, 11, 10), rgb(19, 72, 32), ss(.064, .015, r))
            c = mix(c, rgb(47, 238, 73), ss(.041, .026, r))
            c = mix(c, rgb(162, 255, 171), .83*ss(.027, .014, r))
            lid = mix(rgb(14, 17, 19), COL['iron'], .77*ss(.093, .015, r))
            c = mix(c, lid, ss(-.003, .002, d))
            c = mix(c, rgb(7, 9, 9), band(d, .004))
            c = mix(c, COL['ink'], ss(.063, .08, r))
            c = mix(c, COL['iron'], .9*band(r-.071, .006))
            rim = band(np.hypot(u, v)-.096, .011)*ss(-.042, -.021, v-.43*u)
            c = mix(c, mix(COL['steel'], COL['grey'], ss(.077, .026, v)), .92*rim)
            c = mix(c, rgb(15, 18, 19), ss(.103, .112, np.hypot(u, v)))
        else:
            c = mix(COL['ink'], COL['steel'], band(r-.046, .004))
            a = np.round(np.arctan2(v, u)*4/np.pi)*np.pi/4
            led = np.hypot(u-.023*np.cos(a), v-.023*np.sin(a))
            c = mix(c, rgb(255, 246, 198), ss(.009, .005, led))
        C[m] = c
    return C


def chrome(N):
    f = N[:, 0]*.93+N[:, 2]*.33
    c = mix(COL['iron'], COL['grey'], .24+.58*ss(-.52, .57, f))
    c = mix(c, COL['pearl'], .8*band(f-.38, .12, .13))
    return mix(c, COL['night'], .8*ss(.83, .99, np.abs(f)))


def claw_paint(x, y, z, N):
    # 刃の幅方向に鏡面と磨き分けた面を並べる。
    a = np.arctan2(.404-z, x-.639)
    r = np.hypot(x-.639, z-.404)
    lip = r-.171+.009*ss(.3, 1.3, a)
    C = mix(COL['iron'], COL['grey'], .79*ss(-.056, -.015, lip))
    C = mix(C, COL['white'], .92*band(lip+.018, .018, .007))
    C = mix(C, rgb(125, 123, 115), ss(.014, .022, lip))
    C = mix(C, COL['ink'], .87*band(lip-.012, .004))
    C = mix(C, COL['night'], .86*band(a-.58+.54*lip, .032, .012))
    C = mix(C, COL['ink'], .96*band(a+.16-.94*lip, .031, .019))
    C = fastener(C, x-.841, z-.395, .009)
    C = fastener(C, x-.826, z-.329, .009)
    C = mix(C, chrome(N), .82*ss(.48, 1.12, a))
    C = mix(C, COL['night'], .92*ss(.138, .116, r))
    inner = mix(COL['night'], COL['steel'], .52+.46*N[:, 2])
    inner = mix(inner, COL['ink'], .92*band(a-.46, .091, .036))
    inner = mix(inner, COL['pearl'], .7*band(r-.083, .013))
    return mix(C, inner, ss(.123, .107, r))


def cowling_paint(P):
    u, v, h = ((P-POD) @ POD_FRAME).T
    r = np.hypot(u, v)
    C = mix(COL['grey'], COL['white'], .18+.82*ss(-.094, .07, v))
    C = mix(C, COL['skin'], band(h+.05, .013))
    C = mix(C, COL['blue'], band(h+.025, .011))
    C = mix(C, COL['iron'], .73*band(h-.079+.22*u, .004))
    C = mix(C, COL['ink'], .9*band(h-.158, .004))
    return mix(C, COL['night'], ss(.092, .08, r)*ss(.005, .037, h))


def intake_paint(P):
    u, v, h = ((P-INTAKE) @ INTAKE_FRAME).T
    intake = mix(COL['night'], COL['steel'], .53*band(h % .022-.011, .004))
    intake = mix(intake, COL['grey'], ss(.027, .04, h))
    return mix(intake, COL['ink'], ss(.076, .065, np.hypot(u, v)))


def rear_paint(x, y, z, N):
    d = x-bay_width(z)
    edge = .528-.152*np.maximum(z-.57, 0)
    rim = np.minimum(np.minimum(d, edge-x), .845-z-.063*(x-.373))
    # 赤い外枠は下端でテールランプの鋳枠に突き当たる。
    C = mix(COL['grey'], COL['white'], .23+.77*ss(1.242, 1.352, y))
    frame = ss(.349, .371, z)*np.maximum(ss(.64, .67, z), ss(.423, .46, x))
    enamel = mix(COL['deep'], COL['skin'], ss(.001, .018, rim))
    enamel = mix(enamel, COL['rim'], .74*band(rim-.016, .005))
    enamel = mix(enamel, COL['deep'], .72*band(rim-.043, .006))
    C = mix(C, enamel, ss(.049, .043, rim)*frame)
    C = mix(C, COL['ink'], .96*band(rim, .006)*frame)
    C = mix(C, COL['iron'], .58*band(x-.206, .004)*ss(.44, .421, z))

    # 奥の隔壁、排気口の後ろを通る鋼管、上側の二枚の放熱グリル。
    well = mix(rgb(23, 21, 22), COL['iron'], .52*ss(.43, .71, z))
    tube = np.abs(oval(x, z, .132, .547, .095, .111)-1)
    well = mix(well, rgb(141, 123, 105), .91*ss(.304, .061, tube))
    well = mix(well, COL['ink'], .76*band((z+.38*x) % .049-.024, .004)*ss(.28, .16, tube))
    fin = z+.238*x
    inset = np.minimum(fin-.732, x-.13-.62*(z-.763))
    slats = mix(COL['ink'], COL['grey'], .95*band(fin % .027-.013, .006))
    well = mix(well, slats, ss(.01, .023, inset))
    well = mix(well, COL['steel'], .90*band(inset, .006))
    cowl = z+.19*x
    well = mix(well, COL['skin'], ss(.765, .782, cowl)*ss(.205, .138, x))
    well = mix(well, COL['deep'], .81*band(cowl-.811, .007)*ss(.218, .165, x))
    well = mix(well, COL['rim'], .72*band(cowl-.799, .004)*ss(.218, .165, x))
    well = mix(well, COL['ink'], .98*band(d+.006, .012))
    C = mix(C, well, ss(.006, -.003, d)*ss(.395, .406, z))
    C = mix(C, COL['ink'], .96*band(np.maximum(d, .403-z), .006))
    C = mix(C, COL['deep'], .93*ss(.827, .855, z))
    C = mix(C, COL['ink'], .78*band(z+.112*x-.856, .005)*ss(.265, .193, x))

    C = fastener(C, x-.413, z-.76, .013)
    C = fastener(C, x-.189, z-.382, .009)
    C = crest(C, x-.412, z-.553, 1.03)
    C = mix(C, COL['blue'], band(z-.551, .009)*ss(.279, .286, x)*ss(.366, .352, x))
    marker = panel(x, z, .431, .415, .051, .019, .01)
    C = mix(C, rgb(75, 43, 26), ss(.009, .004, marker))
    C = mix(C, COL['amber'], ss(.003, -.006, marker))
    C = mix(C, rgb(244, 182, 84), .62*band(z-.419, .004)*ss(-.009, -.015, marker))
    reflector = panel(x, z, .323, .414, .031, .021, .006, .29)
    C = mix(C, COL['ink'], ss(.006, .002, reflector))
    C = mix(C, COL['grey'], (.55+.34*np.sin(x*520)*np.cos(z*520))*ss(.001, -.004, reflector))

    # 沈んだテールレンズ、横桟、段付きのバンパーと中央の連結器。
    bumper = mix(COL['night'], COL['steel'], .12+.76*ss(.104, .361, z))
    mould = np.interp(x, [0, .214, .225, .252, .277, .413, .425], [.245, .245, .229, .184, .177, .177, .139])
    bumper = mix(bumper, COL['ink'], .83*band(z-mould, .018))
    bumper = mix(bumper, COL['grey'], .83*band(z-mould, .009))
    bumper = mix(bumper, COL['pearl'], .85*band(z-mould-.005, .003))
    bumper = mix(bumper, COL['ink'], .8*band(z-.097, .041)*band(x-.292, .006))
    grille = panel(x, z, 0, .298, .207-.33*(z-.3), .033)
    bumper = mix(bumper, COL['ink'], ss(.004, 0, grille))
    bumper = mix(bumper, COL['grey'], band((z-.3) % .021-.010, .004)*ss(0, -.009, grille))
    coupling = panel(x, z, 0, .148, .074, .058, .012)
    bumper = mix(bumper, COL['ink'], ss(.012, .006, coupling))
    bumper = mix(bumper, COL['steel'], band(coupling+.012, .013))
    bumper = mix(bumper, COL['grey'], band(coupling+.004, .006))
    bumper = mix(bumper, COL['iron'], ss(.029, .021, x)*ss(.186, .178, z))
    bumper = mix(bumper, COL['grey'], band(x-.115, .014)*band(z-.172, .047))
    light = panel(x, z, .393+.035*ss(.331, .27, .564-z), .295, .106, .051, .017, .038)
    bumper = mix(bumper, COL['ink'], ss(.016, .013, light))
    bumper = mix(bumper, rgb(79, 14, 16), ss(.008, .002, light))
    bumper = mix(bumper, COL['glass'], (.76+.21*np.sin(426*x))*ss(-.003, -.011, light))
    bumper = mix(bumper, rgb(201, 43, 37), .69*band(light+.012, .005))
    bumper = mix(bumper, rgb(255, 132, 106), .73*band(z-.336, .003)*ss(-.008, -.011, light))
    C = mix(C, bumper, ss(.359, .350, z))
    C = mix(C, COL['ink'], .9*band(z-.353, .006))
    return C


def port_paint(P, N):
    nearest = np.argmin([np.linalg.norm(P-[x, y, z], axis=1)/size for x, y, z, size in PORTS], 0)
    C = np.zeros_like(P)
    for j, (x, y, z, size) in enumerate(PORTS):
        m = nearest == j
        u, v = (P[m, 0]-x)/size, (P[m, 2]-z)/size
        r = np.hypot(u, v)
        bronze = rgb(188, 121, 61) if j == 0 else rgb(76, 112, 129)
        steel = mix(COL['iron'], chrome(N[m]), .64+.32*ss(-.7, .64, v))
        c = mix(COL['ink'], steel, band(r-.855, .109, .063))
        c = mix(c, bronze, (.76-.46*v)*band(r-.633, .071, .049))
        c = mix(c, COL['grey'], .84*band(r-.78, .039, .027))
        c = mix(c, COL['ink'], .82*band(r-.512, .044, .022))
        C[m] = mix(c, bronze, .59*ss(.529, .118, r))
    return C


def stinger_paint(x, y, z, N):
    u = np.abs(x-STING_X)
    h = z+.255*(y-1.434)
    ring = h-.51
    steel = chrome(N)
    C = mix(COL['iron'], steel, .24+.62*ss(.02, .129, u))
    C = mix(C, COL['night'], ss(-.064, -.083, ring))
    C = mix(C, COL['ink'], band(ring, .009))
    C = mix(C, COL['pearl'], .84*band(ring+.014, .006))
    C = mix(C, COL['ink'], .96*band(h-.589+.54*u-.107*ss(.054, .131, u), .006))
    grille = panel(u, h, 0, .64, .026-.12*(h-.641), .053, .004)
    C = mix(C, COL['ink'], ss(.01, .004, grille))
    C = mix(C, COL['steel'], band(h % .019-.0095, .003)*ss(0, -.004, grille))
    C = mix(C, COL['ink'], .88*band(u-.059-.28*(.729-h), .006)*ss(.648, .678, h))
    C = mix(C, rgb(17, 20, 22), ss(.72, .735, h+.73*u))
    C = mix(C, steel, ss(.736, .747, h+.62*u))
    return C


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'body':
        return shell_paint(x, y, z, N)
    if part == 'head':
        return head_paint(x, y, z, N)
    if part == 'jaw':
        d = z-.151-.161*x*x
        C = mix(COL['iron'], rgb(174, 179, 186), ss(.003, .015, d))
        C = mix(C, COL['night'], ss(.01, -.027, d))
        C = mix(C, COL['ink'], .87*band(d, .006))
        C = mix(C, COL['blue'], band(d-.038, .012))
        C = mix(C, COL['skin'], band(d-.059, .011))
        lining = np.maximum(ss(-.014, -.002, z-np.interp(x, BITE, JAW)),
                             ss(.32, .76, N[:, 2])*ss(.195, .274, z))
        return mix(C, rgb(22, 21, 25), lining)
    if part == 'mask':
        return mask_paint(x, y, z, N)
    if part == 'bumper':
        f = z-.81*x*x
        C = mix(COL['steel'], rgb(176, 182, 189), ss(.383, .518, f))
        C = mix(C, COL['iron'], .67*ss(.344, .406, x)+.38*ss(.552, .636, f))
        seam = stroke(x, f, [(0, .481), (.126, .494), (.144, .518), (.167, .52),
                             (.207, .49), (.239, .51), (.247, .557), (.32, .604), (.389, .565)])
        C = mix(C, COL['iron'], .92*band(seam, .006))
        C = mix(C, COL['white'], .64*band(seam-.009, .003))
        C = mix(C, COL['night'], ss(.405, .389, f))
        lip = panel(x, f, .126, .425, .069, .03, .01, .046)
        C = mix(C, COL['iron'], ss(.011, .008, lip))
        C = mix(C, COL['white'], ss(.006, .002, lip))
        C = mix(C, COL['ink'], ss(.008, .003, panel(x, f, .126, .421, .06, .019, .007, .046)))
        C = mix(C, rgb(24, 115, 75), ss(.001, -.005, panel(x, f, .126, .421, .055, .013)))
        C = mix(C, COL['grey'], ss(.057, .05, x))
        C = mix(C, COL['night'], .89*band(x-.052, .005))
        C = mix(C, COL['steel'], .85*band(x, .003))
        C = mix(C, COL['night'], ss(.01, .006, panel(x, f, 0, .409, .038, .02)))
        return mix(C, COL['white'], ss(.002, -.003, panel(x, f, 0, .409, .036, .017)))
    if part == 'eyes':
        return eyes_paint(P)
    if part == 'badges':
        return badge_paint(P)
    if part == 'feet':
        C = mix(COL['night'], COL['steel'], .56*ss(.038, .128, z))
        C = mix(C, COL['ink'], .84*band(z-.073, .008))
        C = mix(C, COL['grey'], .63*band(z-.087, .006))
        return mix(C, COL['ink'], ss(.047, .021, z))
    if part == 'claw':
        return claw_paint(x, y, z, N)
    if part == 'cowling':
        return cowling_paint(P)
    if part == 'intake':
        return intake_paint(P)
    if part == 'horn':
        h = z+.435*(y-.742)
        C = mix(COL['skin'], chrome(N), ss(1.211, 1.223, h))
        C = mix(C, COL['ink'], .88*band(h-1.259, .006))
        C = mix(C, COL['iron'], .7*band(h-1.213, .006))
        return mix(C, COL['night'], .73*ss(.76, .97, np.abs(N[:, 0])))
    if part == 'rear':
        return rear_paint(x, y, z, N)
    if part == 'ports':
        return port_paint(P, N)
    if part == 'stinger':
        return stinger_paint(x, y, z, N)
    if part == 'hitch':
        C = mix(COL['iron'], COL['grey'], .53+.4*N[:, 2])
        C = mix(C, COL['ink'], band(np.abs(x)-.065, .005)*ss(.35, -.05, N[:, 1]))
        C = mix(C, COL['night'], ss(.054, .04, np.abs(x))*band(z-.147, .032)*ss(1.45, 1.427, y))
        return mix(C, COL['grey'], .88*ss(.6, .89, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'horn': .32, 'stinger': .37, 'claw': .38, 'ports': .37, 'jaw': .78,
             'head': .62, 'body': .55, 'mask': .55, 'rear': .67, 'cowling': .57}.get(part, .48)

    def surface(q):
        grain = noise(q*42)-.5
        h = .00033*grain
        x, y, z = q.T
        if part == 'body':
            _, _, _, _, _, _, groove = plates(x, y, z)
            h -= .004*ss(.016, .003, groove)
        elif part == 'mask':
            h -= .003*ss(.011, .001, engravings(x, z))*ss(.007, .018, mask_edge(x, z))
            h += .004*ss(.004, -.003, panel(x, z, 0, 1.301, .019, .056, .016))
            h += .005*ss(.005, -.006, panel(x, z, 0, .777, .034, .049, .012))
        elif part == 'rear':
            d = x-bay_width(z)
            h += .003*band((z+.238*x) % .027-.013, .006)*ss(.671, .716, z)*ss(0, -.022, d)
            h += .005*ss(.003, -.01, panel(x, z, .435, .415, .054, .024, .008))
            h += .006*ss(.003, -.01, panel(x, z, .394, .295, .109, .05, .012))
        elif part == 'eyes':
            u, v, _ = ((q-EYE) @ EFRAME).T
            h += .004*ss(-.009, .003, v-.57*u+.008)*ss(.077, .059, np.hypot(u, v))
        return h, np.ones(len(q)), .5+.042*grain, np.full(len(q), rough)
    return surface
