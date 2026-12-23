"""ハム。長い桜色の耳、横に流した前髪と、まるいおなかのウサギ。"""
import numpy as np
from scipy.interpolate import CubicSpline
from sculpt import Blade, Part, rot
from sculpt import smoothstep as ss

NAME = 'hum'
MOTION = 'chubby'
CRISP = True
EXTRA = {'glow': 1.32, 'dim': .43}
SHADE = (.90, .79, .76)
PALETTE = {
    'skin': (141, 82, 54), 'apricot': (189, 108, 78), 'rust': (124, 68, 48),
    'shade': (108, 63, 53), 'cocoa': (65, 49, 46), 'mantle': (122, 89, 79),
    'cream': (255, 210, 177), 'milk': (255, 231, 206), 'sand': (197, 145, 118),
    'rose': (155, 57, 72), 'petal': (177, 71, 88), 'blush': (149, 95, 99),
    'berry': (148, 49, 61), 'cap': (91, 58, 47), 'crown': (151, 114, 100),
    'hair': (62, 41, 34), 'lock': (103, 61, 42), 'honey': (246, 144, 44),
    'ink': (38, 24, 21), 'iris': (77, 43, 44), 'pupil': (59, 35, 35),
    'ruby': (128, 62, 67), 'shine': (210, 124, 128), 'white': (255, 255, 255),
    'mouth': (66, 25, 30), 'tongue': (191, 80, 89), 'claw': (62, 42, 35),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}

BONES = {
    'hips':   (None,    (0, .035, .485), (0, .03, .62)),
    'spine':  ('hips',  (0, .03, .62), (0, .02, .76)),
    'chest':  ('spine', (0, .02, .76), (0, .0, .90)),
    'neck':   ('chest', (0, .0, .90), (0, -.02, 1.00)),
    'head':   ('neck',  (0, -.02, 1.00), (0, -.045, 1.32)),
    'jaw':    ('head',  (0, -.182, 1.049), (0, -.278, 1.030)),
    'ear1L':  ('head',  (.142, .002, 1.325), (.209, .025, 1.63)),
    'ear2L':  ('ear1L', (.209, .025, 1.63), (.296, .105, 2.01)),
    'tail1':  ('hips',  (0, .23, .568), (0, .375, .650)),
    'thighL': ('hips',  (.194, .045, .495), (.252, -.090, .323)),
    'shinL':  ('thighL', (.252, -.090, .323), (.219, .042, .108)),
    'footL':  ('shinL', (.219, .042, .108), (.262, -.192, .047)),
    'clavL':  ('chest', (.088, .005, .845), (.228, .012, .817)),
    'armL':   ('clavL', (.228, .012, .817), (.381, .038, .720)),
    'foreL':  ('armL',  (.381, .038, .720), (.458, -.005, .588)),
    'handL':  ('foreL', (.458, -.005, .588), (.480, -.048, .498)),
}
# 腹中央の継ぎ目は、下腹は左右の腿、上腹は胴の骨だけで対称に支える。
BONE_R = {
    'hips': .225, 'spine': .225, 'chest': .152, 'neck': .177, 'head': .19, 'jaw': .05,
    'ear1': .099, 'ear2': .10, 'tail1': .105, 'thigh': .168, 'shin': .112, 'foot': .132,
    'clav': .093, 'arm': .097, 'fore': .104, 'hand': .110,
}
TEXEL = {'head': 2.45, 'jaw': 1.8, 'nose': 2., 'hair': 1.62, 'ears': 1.10,
         'body': .96, 'arms': .97, 'tail': .96}


def mix(c, color, t):
    if isinstance(color, str):
        color = COL[color]
    return c + (color - c) * np.clip(t, 0, 1)[:, None]


class Ear:
    """耳の反りと先細り。外側の厚みを残し、前側は縁の内側だけくぼませる。"""
    # 高さ、軸の x, y、半幅、前後の厚さと幅の比
    profile = np.array([
        (1.265, .138, .006, .000, .76), (1.319, .145, .000, .073, .68),
        (1.405, .172, .002, .105, .56), (1.545, .202, .018, .118, .50),
        (1.687, .231, .035, .108, .47), (1.826, .264, .064, .078, .50),
        (1.940, .287, .092, .044, .58), (1.992, .298, .103, .021, .68),
        (2.013, .300, .107, .000, .75),
    ])
    axis = CubicSpline(profile[:, 0], profile[:, [1, 2, 4]])
    width2 = CubicSpline(profile[:, 0], profile[:, 3]**2)

    def bounds(self):
        return np.array([.044, -.078, 1.26]), np.array([.345, .145, 2.02])

    @classmethod
    def coords(cls, x, y, z):
        t = np.clip(z, 1.265, 2.013)
        cx, cy, depth = np.moveaxis(cls.axis(t), -1, 0)
        w2 = cls.width2(t)
        dx = x - cx
        v = y - cy - .20 * dx
        edge = np.sqrt(np.maximum(w2, 0)) - np.abs(dx)
        lining = edge - .031 - .18 * np.maximum(z-1.86, 0) - .45 * np.maximum(1.39-z, 0)
        return dx, v, w2, depth, lining

    def dist(self, x, y, z):
        dx, v, w2, depth, lining = self.coords(x, y, z)
        inner = .043 * ss(-.011, .048, lining) * ss(.014, -.016, v)
        r2 = dx*dx + ((v-inner)/depth)**2
        d = (r2-w2) / np.sqrt(4*r2 + .0006 + self.width2(z, 1)**2)
        return np.maximum(d, np.maximum(1.265-z, z-2.013))


def lip(x):
    # 口の中心をほんの少し持ち上げ、左右の口角へ一度下がってから戻る。
    return 1.048 + .010 * np.exp(-(x/.014)**2) + .004 * ss(.022, .039, x)


class Chin:
    """鼻先に収まる下あご。開口時にだけ見える暗い口内を軸までつなぐ。"""
    def bounds(self):
        return np.array([-.060, -.295, .99]), np.array([.060, -.165, 1.145])

    def dist(self, x, y, z):
        h = z - lip(np.abs(x))
        f = -y - .182
        r = np.sqrt((x/.049)**2 + ((f-.047)/.047)**2 +
                    (h/np.where(h > 0, .014, .042))**2)
        jaw = (r-1) * .035
        roof = np.maximum.reduce(np.broadcast_arrays(
            np.hypot(f, h) - (.078 - 6*x*x), -h, -f, np.abs(x)-.041))
        return np.minimum(jaw, roof)


class MuzzleCut:
    def bounds(self):
        return np.array([-.052, -.32, .995]), np.array([.052, -.20, 1.07])

    def dist(self, x, y, z):
        h = z - lip(np.abs(x))
        return np.maximum(h+.001, .046 * (np.sqrt((x/.046)**2 + ((y+.285)/.073)**2 +
                                                   ((h+.005)/.033)**2)-1))


class Lock:
    """毛束の軸と楕円断面を滑らかにつなぐ。末尾の二列は半幅と厚み。"""
    def __init__(self, path, normal):
        data = np.asarray(path)
        points = data[:, :3]
        self.axis = points[-1] - points[0]
        self.length = np.linalg.norm(self.axis)
        self.axis /= self.length
        self.side = np.cross(self.axis, normal)
        self.side /= np.linalg.norm(self.side)
        self.up = np.cross(self.side, self.axis)
        self.origin = points[0]
        self.section = CubicSpline((points-self.origin) @ self.axis, data, bc_type='natural')
        self.lo = points.min(0) - data[:, 3].max()
        self.hi = points.max(0) + data[:, 3].max()

    def bounds(self):
        return self.lo, self.hi

    def dist(self, x, y, z):
        d = self.axis
        a, b, c = self.origin
        u = d[0]*(x-a) + d[1]*(y-b) + d[2]*(z-c)
        t = np.clip(u, 0, self.length)
        cx, cy, cz, width, height = np.moveaxis(self.section(t), -1, 0)
        x, y, z = x-cx, y-cy, z-cz

        def along(v):
            return v[0]*x + v[1]*y + v[2]*z

        p = along(self.side)/np.maximum(width, .002)
        q = np.hypot(along(self.up), u-t)/np.maximum(height, .002)
        return (np.hypot(p, q)-1)*height


def forelock(p, path, normal):
    p.add(Lock(path, normal), k=.008, mat='hair')


def head_parts():
    h = Part('head', voxel=.0032, tris=1510, bone='head')
    h.ball((0, -.028, 1.175), (.228, .203, .216))
    h.ball((0, -.044, 1.107), (.223, .201, .128), k=.049)
    # 白いほお袋をこめかみから鼻先へ回す。
    h.ball((.106, -.134, 1.089), (.113, .108, .081), rot(0, -9, 15), k=.041, mirror=True)
    h.ball((0, -.207, 1.098), (.094, .079, .073), k=.032)
    h.ball((0, -.154, 1.037), (.144, .099, .057), k=.034)
    for z, end, tip in ((1.084, .261, 1.128), (1.058, .259, 1.087)):
        h.add(Blade((.151, -.080, z), (end, -.042, tip), .043, .004, .059, .004, (0, -1, 0)),
              k=.018, mirror=True)
    h.add(MuzzleCut(), k=.003, cut=True)
    j = Part('jaw', voxel=.0022, tris=282, bone='jaw')
    j.add(Chin(), mat='cream')
    nose = Part('nose', voxel=.0015, tris=88, bone='head')
    nose.add(Blade((0, -.284, 1.097), (0, -.284, 1.086),
                   .0162, .005, .008, .004, (0, -1, 0)), mat='ink')
    e = Part('ears', voxel=.0043, tris=1244)
    e.bones = ['ear1', 'ear2']
    e.add(Ear(), mirror=True)
    e.cone((.313, .103, 1.960), (.325, .111, 2.011), .018, .002, k=.004, mirror=True)

    # 耳の先の二股と、耳裏の付け根で外へ跳ねる短い毛。
    e.add(Blade((.311, .110, 1.991), (.316, .116, 2.024), .0015, .010,
                .024, .024, (0, 1, 0)), k=.002, mirror=True, cut=True)
    for x, y, z in ((.258, .055, 1.424), (.276, .060, 1.471)):
        e.cone((x-.020, y-.019, z), (x+.016, y, z+.020),
               .023, .002, k=.007, mirror=True)

    # 三つの前髪だけは左右で違う方向に流す。襟足側も一房にまとめる。
    m = Part('hair', voxel=.0038, tris=980, bone='head', only=True)
    m.ball((-.011, -.038, 1.387), (.102, .119, .051), mat='hair')
    forelock(m, [(.035, -.048, 1.392, .049, .027), (.002, -.144, 1.364, .061, .032),
                 (-.042, -.213, 1.289, .045, .025), (-.039, -.236, 1.239, .004, .003)], (0, -1, .55))
    forelock(m, [(.040, -.044, 1.390, .037, .026), (.051, -.138, 1.362, .041, .030),
                 (.040, -.206, 1.297, .031, .019), (.029, -.232, 1.251, .003, .003)], (.3, -1, .48))
    forelock(m, [(.045, -.075, 1.391, .042, .024), (-.042, -.166, 1.360, .056, .033),
                 (-.109, -.196, 1.308, .031, .021), (-.165, -.177, 1.263, .003, .002)], (-.52, -1, .61))
    forelock(m, [(.01, -.093, 1.397, .044, .028), (-.087, -.111, 1.393, .037, .024),
                 (-.162, -.107, 1.421, .003, .003)], (0, -1, 0))
    forelock(m, [(.044, -.072, 1.382, .039, .026), (.011, -.077, 1.441, .025, .019),
                 (-.042, -.055, 1.506, .002, .003)], (0, -1, .2))
    forelock(m, [(.062, -.058, 1.373, .030, .019), (.068, -.048, 1.421, .017, .016),
                 (.063, -.015, 1.484, .002, .002)], (0, -1, 0))
    forelock(m, [(-.01, -.020, 1.386, .064, .038), (0, .085, 1.372, .084, .035),
                 (0, .155, 1.319, .067, .028), (0, .181, 1.240, .004, .003)], (0, 1, .9))
    return [h, j, nose, e, m]


TOES = ((.174, -.183), (.260, -.212), (.345, -.183))


def parts():
    b = Part('body', voxel=.0065, tris=2630)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav']
    b.ball((0, .046, .535), (.284, .236, .248))
    b.ball((0, -.065, .584), (.273, .252, .237), k=.069)
    b.ball((0, .004, .778), (.204, .186, .169), k=.088)
    b.cone((0, -.004, .850), (0, -.018, 1.055), .128, .088, k=.035)
    b.ball((.164, .029, .838), (.129, .096, .065), rot(0, 13), k=.059, mirror=True)
    b.ball((0, .063, .895), (.141, .080, .091), k=.056)
    # 臀部は丸く、膝の上に水滴のようにふくらむ。
    b.ball((.245, .011, .411), (.182, .202, .223), rot(7, -24), k=.068, mirror=True)
    b.ball((.283, -.041, .350), (.163, .193, .151), rot(0, 15), k=.063, mirror=True)
    b.cone((.222, -.032, .319), (.209, .039, .106), .137, .097, k=.053, mirror=True)
    b.ball((.250, -.039, .053), (.136, .196, .065), k=.043, mirror=True)
    for x, y in TOES:
        b.ball((x, y, .041), (.058, .082, .066), k=.014, mirror=True)
    b.box((.26, -.045, -.064), (.25, .34, .066), round=.022, cut=True, k=.015, mirror=True)

    a = Part('arms', voxel=.0045, tris=1480)
    a.bones = ['chest', 'clav', 'arm', 'fore', 'hand']
    a.chain([(.138, .023, .851, .066), (.260, .027, .818, .073),
             (.359, .034, .738, .082), (.433, .008, .650, .098),
             (.466, -.010, .585, .090)], n=4, k=.019, mirror=True)
    # 指の先は丸めて手のひら側へ巻き込む。
    for x, z, w in ((.432, .494, .035), (.491, .533, .037), (.531, .571, .029)):
        a.chain([(x-.026, -.035, z+.069, w*1.16), (x+.004, -.067, z+.017, w),
                 (x-.006, -.038, z, w*.86)], n=3, k=.006, mirror=True)
    # 指の裏から親指を内へ返す。背面から手のひらの凹みが見える。
    a.chain([(.465, .029, .551, .049), (.447, .073, .518, .041),
             (.412, .095, .535, .031), (.376, .116, .568, .020)], n=4, k=.010, mirror=True)
    for x, z in ((.459, .531), (.507, .570)):
        a.cone((x-.018, -.071, z-.048), (x+.010, -.110, z+.035),
               .012, .003, k=.004, mirror=True, cut=True)
    t = Part('tail', voxel=.0046, tris=344, bone='tail1')
    t.ball((0, .312, .618), (.105, .110, .101))
    t.cone((0, .345, .667), (0, .340, .756), .053, .005, k=.020)
    return [b, a, t] + head_parts()


def sheets():
    return []


def eyelids(x, z):
    """内側が細く、目尻が丸く上がった目。白い頬が虹彩の下を少し隠す。"""
    u = np.clip((x-.060)/.107, 0, 1)
    arc = np.sqrt(4*u*(1-u))
    top = 1.111 + .042*u + arc*(.033+.010*u)
    bottom = 1.111 + .042*u - arc*(.013+.015*u)
    return np.minimum(np.minimum(z-bottom, top-z), np.minimum(x-.060, .167-x))


def displace(part, P, N):
    if part == 'head':
        x, y, z = P.T
        d = eyelids(x, z)
        return (.006 * ss(-.002, .026, d) - .0025 * ss(.012, .001, np.abs(d))) * ss(-.13, -.18, y)
    return np.zeros(len(P))


def face(P, noise):
    x, y, z = P.T
    front = ss(.024, -.034, y)
    c = mix(COL['skin'], 'apricot', .58 * ss(1.175, 1.35, z) * (1-front))
    c = mix(c, 'shade', .87 * ss(1.239, 1.11, z) * (1-front))
    c = mix(c, 'rust', .26 * ss(.170, .235, x))
    # 後頭部は中心から両耳へ分かれる逆毛。顔側へは回さない。
    rear = ss(.008, .105, y)
    flow = noise(np.c_[x*19, y*18, z*78-4*np.sin(16*x+z*4)])
    t = z+.065*(flow-.5)
    c = mix(c, 'apricot', .77*rear*ss(1.151, 1.239, t))
    c = mix(c, 'rust', .39*rear*ss(.014, .006, np.abs(t-1.211-.17*x)))
    c = mix(c, 'sand', .47*rear*ss(1.201, 1.354, t+.12*x))
    c = mix(c, 'shade', .52*rear*ss(1.184, 1.151, t))
    # クリーム色のほお袋。あごの下から後頭部へも続く。
    edge = (1.116 + .033 * ss(.086, .008, x) + .025*ss(.187, .26, x) -
            .097*ss(-.077, .122, y)*ss(.232, .140, x) - .032*ss(.068, .146, y))
    cream = mix(COL['cream'], 'milk', ss(1.039, 1.105, z))
    cream = mix(cream, 'sand', .74*ss(-.03, .065, y) + .22*ss(1.045, .993, z))
    c = mix(c, cream, ss(-.003, .003, edge-z))
    # 深い栗色のまぶたと、下端に光をためた赤茶色の瞳。
    d = eyelids(x, z)
    eye = mix(COL['ink'], 'cocoa', .46 * ss(.002, .012, d))
    iris = np.hypot((x-.103)/.036, (z-1.121)/.035)
    lower = ss(1.149, 1.110, z)
    shade = mix(COL['iris'], 'ruby', .88*lower)
    shade = mix(shade, 'shine', .99*ss(.48, .86, iris)*lower*ss(.083, .123, x))
    pupil = np.hypot((x-.101)/.021, (z-1.141)/.026)
    shade = mix(shade, 'pupil', .82*ss(1.12, .89, pupil))
    eye = mix(eye, shade, ss(1.05, .91, iris)*ss(-.001, .003, d))
    eye = mix(eye, 'white', ss(.0080, .0052, np.hypot(x-.086, z-1.140)))
    c = mix(c, 'apricot', .52*ss(-.011, -.006, d) * ss(1.105, 1.145, z)*front)
    c = mix(c, eye, ss(-.0019, .0019, d)*front)
    c = mix(c, cream, ss(1.115, 1.109, z+.14*(x-.088))*front*ss(.05, .075, x)*ss(.155, .130, x))
    # 眼頭に沿う短い筆の線。
    u = np.clip((x-.050)/.039, 0, 1)
    brow = 1.136 + .049*u - .012*u*u
    stroke = ss(.0062-.003*u, .0013, np.abs(z-brow)) * ss(.047, .053, x)*ss(.092, .075, x)
    c = mix(c, 'ink', stroke*front)
    h = z-lip(x)
    inside = ss(-.200, -.214, y)*ss(-.254, -.232, y)*ss(.044, .030, x)*ss(.005, -.001, h)*ss(-.034, -.017, h)
    c = mix(c, 'mouth', inside)
    line = ss(.0083, .0036, np.abs(h-.0048))*ss(.041, .032, x)*ss(-.232, -.257, y)
    return mix(c, 'ink', line)


def hair(P, N, noise):
    x, y, z = P.T
    c = mix(COL['hair'], 'lock', .57*ss(.06, .85, N[:, 2]) + .35*ss(1.31, 1.41, z))
    # 一房だけ左へ大きく払った毛の筋。
    swoop = z - 1.366 - .37*x + 1.97*x*x
    c = mix(c, 'lock', .60*ss(-.005, .003, swoop)*ss(.068, .035, swoop)*ss(-.093, -.165, y))
    c = mix(c, 'hair', .57*ss(.009, .002, np.abs(swoop+.009))*ss(-.073, -.165, y))
    c = mix(c, 'crown', ss(.018, .113, y) * ss(1.209, 1.38, z))
    streak = noise(np.c_[125*x - 2*np.sin(12*z), y*18, z*13])
    c = mix(c, 'hair', ss(.09, .15, y)*ss(.38, .83, streak)*.32)
    # 三つの琥珀色の照り。それぞれ毛束の流れに沿わせる。
    for u, v, w, h, slope in [(-.091, 1.410, .017, .010, -.68), (-.051, 1.357, .020, .009, .28),
                               (.037, 1.347, .024, .008, .65)]:
        d = np.hypot((x-u)/w, (z-v-slope*(x-u))/h)
        c = mix(c, 'honey', ss(1.13, .80, d)*ss(-.10, -.15, y))
    return c


def ears(P, noise):
    x, y, z = P.T
    dx, v, w2, _, lining = Ear.coords(x, y, z)
    u = dx / np.sqrt(np.maximum(.0001, w2))
    # 耳の焦げ茶の切り替えを、表と裏で縁に回り込むように傾ける。
    rear = ss(-.008, .025, v)
    cap = ss(1.582, 1.596, z+.043*u+.073*rear)
    c = mix(COL['skin'], 'rust', .75*ss(.01, .05, v))
    c = mix(c, 'apricot', ss(.020, .047, v)*ss(.31, -.64, u)*ss(1.362, 1.582, z))
    brown = mix(COL['cap'], 'cocoa', .84*ss(-.008, .01, v))
    brown = mix(brown, 'crown', ss(1.56, 2., z)*rear*ss(.90, -.7, u))
    # 頂点に向かって収束する耳裏の毛の流れ。
    wave = noise(np.c_[u*4, v*8, z*7])
    fiber = u*13 + 2.5*wave - 3.0*np.sin(4*z)
    tufts = noise(np.c_[fiber, v*37, z*10])
    brown = mix(brown, 'crown', .39*ss(.51, .86, tufts)*rear*ss(1.49, 1.68, z))
    brown = mix(brown, 'sand', .67*ss(1.89, 2.018, z+.046*(tufts-.5))*rear)
    c = mix(c, 'sand', .30*ss(.51, .88, tufts)*rear)
    c = mix(c, brown, cap)
    c = mix(c, 'hair', .27*ss(.90, .99, np.abs(u))*cap)
    inner = ss(-.002, .002, lining) * ss(.006, -.005, v)
    pink = mix(COL['berry'], 'rose', ss(.002, .035, lining)*ss(1.34, 1.57, z))
    pink = mix(pink, 'petal', ss(1.706, 1.722, z-.045*u)*.81 + .12*ss(1.4, 1.75, z))
    fold = np.abs(dx - .44*(z-1.530))
    pink = mix(pink, 'petal', .36*ss(.004, .028, lining)*ss(.028, .018, fold)*ss(1.70, 1.56, z))
    pink = mix(pink, 'berry', .47*ss(.065, .015, np.abs(dx+.048))*ss(1.726, 1.56, z))
    roots = np.interp(dx, [-.115, -.070, -.039, -.026, -.011, .017, .10],
                     [1.32, 1.369, 1.416, 1.379, 1.401, 1.342, 1.30])
    pink = mix(pink, 'blush', ss(roots+.006, roots-.004, z))
    return mix(c, pink, inner)


def torso(P, noise):
    x, y, z = P.T
    # 背中の腰に沿って、毛先が外に流れる二段の色分け。
    back = ss(-.017, .121, y)
    fur = noise(np.c_[x*38-z*19, y*35, z*9])-.5
    fine = noise(np.c_[x*82-z*50, y*65, z*15])-.5
    c = mix(COL['skin'], 'apricot', back*.93 + .49*ss(.345, .475, z)*ss(.651, .5, z))
    # 肩の切り替えは胸毛の下まで回して、腕の付け根をなじませる。
    c = mix(c, 'mantle', ss(.684, .746, z)*ss(.311, .270, x)*ss(.059, -.036, y))
    level = z+.043*fur+.034*fine-(.095+.076*ss(.32, .035, x))*back
    c = mix(c, 'rust', ss(.420, .411, level) * (.13+.67*back))
    c = mix(c, 'shade', back*ss(.350, .336, level-.017*fine))
    c = mix(c, 'apricot', .34*ss(.26, .45, x)*ss(.405, .456, z)*ss(.57, .46, z)*(1-back))
    # 肩甲骨の間。上縁の切れ込みから尾に向かって細くなる。
    top = .855 + .84*x
    width = np.interp(z, [.663, .717, .782, .878, .921, .949], [0, .041, .073, .094, .094, .080])
    mark = np.minimum(top-z, width-x)
    c = mix(c, 'mantle', ss(-.003, .003, mark)*back*ss(.951, .933, z))
    tuft = np.abs(x)+.48*np.abs(z-.955)
    c = mix(c, 'shade', .72*ss(.013, .006, tuft)*back)
    c = mix(c, 'cocoa', .29*ss(-.003, .003, mark)*(1+ss(.827, .734, z))*back)
    ring = np.hypot(x, z-.609)
    c = mix(c, 'rust', .72*ss(.147, .094, ring-.015*fur)*back)
    knot = np.abs(np.abs(z-.382)-x*.72)
    c = mix(c, 'ink', ss(.0064, .002, knot) * ss(.022, .012, x)*back)
    c = bib_color(P, c, fur)
    return feet(P, c, back, fine)


def bib_color(P, c, fur):
    """前胸からおなか、腿の内側へとつながる白い毛。"""
    x, y, z = P.T
    bib = np.interp(z, [.200, .24, .282, .351, .42, .50, .585, .673, .745, .796, .853, .902, .959, 1.04],
                    [.147, .177, .185, .233, .263, .269, .272, .245, .185, .170, .157, .122, .097, .082])
    tufts = np.interp(z, [.20, .247, .255, .311, .384, .404, .420, .65, .742, .78, .801, .820, .851, .870, .884, .912],
                     [0, .026, .012, .016, .032, .006, .007, .002, .018, .004, .022, .007, .009, .023, .002, .003])
    cream = mix(COL['cream'], 'milk', ss(.593, .628, z+.71*x*x)*.80 + .20*ss(.57, .72, z))
    cream = mix(cream, 'sand', .21*ss(.444, .405, z+.49*x*x) + .21*ss(.38, .24, z))
    # 腹の下の折り返しと、胸の毛が落とす浅い影。
    belly = z - .409 - .115*(x/.256)**2
    cream = mix(cream, 'sand', .69 * ss(.006, -.003, belly)*ss(-.058, -.022, belly))
    cream = mix(cream, 'sand', .27 * ss(.027, .004, np.abs(z-.782-.45*x*x)))
    collar = np.interp(x, [0, .012, .029, .059, .072, .101], [.935, .909, .962, .917, .953, .904])
    cream = mix(cream, 'sand', .86*ss(collar-.004, collar+.003, z))
    mask = ss(.005, -.006, x-bib-tufts+.008*fur) * ss(.02, -.062, y)
    inside = np.interp(z, [.2, .251, .27, .31, .339, .365, .396], [.157, .115, .10, .133, .146, .119, .103])
    leg_fur = ss(inside-.006, inside+.004, x)*ss(.222, .239, z+.021*fur-.50*np.abs(x-.155))
    hem = ss(.319, .332, z-1.7*x*x)
    mask *= np.maximum(leg_fur, hem)
    c = mix(c, 'mantle', ss(.385, .333, z)*ss(.212, .17, x)*ss(.06, -.022, y))
    return mix(c, cream, mask)


def feet(P, c, back, fine):
    """脛の内側は灰茶。足先は低く、足の裏は歩行絵と同じ肉球。"""
    x, y, z = P.T
    foot = ss(.248, .184, z)
    leg = mix(COL['shade'], 'skin', .13+.87*ss(.085, .068, z)*ss(-.146, -.202, y) + .81*back)
    leg = mix(leg, 'rust', .73*ss(.101, .085, z+.031*fine)*back)
    leg = mix(leg, 'cocoa', .38*ss(.193, .208, z-.30*(x-.266))*ss(.12, -.013, y))
    leg = mix(leg, 'mantle', ss(.19, .183, x-.86*(z-.148))*ss(.082, .108, z)*ss(.065, .001, y))
    c = mix(c, leg, foot)
    c = mix(c, 'sand', ss(.049, .036, z-.010*fine)*ss(-.045, .075, y) + ss(.013, .005, z))
    toe_gap = np.abs(np.abs(x-.26)-.043)
    c = mix(c, 'cocoa', .83*ss(.011, .002, toe_gap+.063*z)*ss(-.174, -.238, y)*ss(.10, .065, z))
    pad = np.hypot((x-.253)/.080, (y+.060)/.061)
    for u, v in TOES:
        pad = np.minimum(pad, np.hypot((x-u)/.031, (y-v)/.040))
        nail = np.hypot((x-u)/.035, (z-.011)/.048)
        c = mix(c, 'claw', ss(1.07, .93, nail)*ss(v-.032, v-.055, y))
    return mix(c, 'claw', ss(1.08, .89, pad)*ss(.015, .006, z))


def arms(P, N):
    x, y, z = P.T
    c = mix(COL['skin'], 'apricot', .88*ss(.013, .092, y))
    c = mix(c, 'rust', .85*ss(.760, .771, z+.13*(x-.346))*ss(.08, .018, y))
    c = mix(c, 'mantle', ss(.278, .265, x-.17*(z-.798))*ss(.08, .038, y))
    c = mix(c, 'rust', .56*ss(.615, .577, z-.30*(x-.46)))
    # 腕の内側を通る白い毛は指先で細くする。
    edge = .949 - .70*x - .31*np.maximum(x-.34, 0)
    edge += .012*np.sin(71*x+34*z)*ss(.268, .366, x)*ss(.493, .446, x)
    c = mix(c, 'shade', ss(.009, .055, y)*ss(edge+.075, edge+.058, z))
    palm = mix(COL['sand'], 'mantle', .24*ss(.6, .05, N[:, 2]))
    c = mix(c, palm, ss(.019, .06, y)*ss(edge+.042, edge+.028, z))
    grip = ss(.557, .527, z-.60*(.423-x))*ss(.005, .049, y)
    c = mix(c, 'rust', grip)
    c = mix(c, 'cream', ss(.073, .098, y)*ss(.401, .377, x)*ss(.606, .570, z)*ss(.536, .566, z))
    line = np.minimum(np.abs(x-.460-.37*(z-.531)), np.abs(x-.510-.42*(z-.573)))
    arc = z - .72*(x-.447)
    c = mix(c, 'claw', .78*ss(.504, .486, arc)*ss(.003, -.036, y)*ss(-.076, -.050, y)*ss(.531, .49, x))
    return mix(c, 'claw', ss(.008, .002, line)*ss(.552, .522, arc)*ss(-.018, -.052, y))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'head':
        return face(P, noise)
    if part == 'nose':
        return mix(C, 'cocoa', .82*ss(1.089, 1.10, z))
    if part == 'jaw':
        h = z-lip(x)
        c = mix(C, 'mouth', ss(.004, .009, h)*ss(-.273, -.256, y))
        c = mix(c, 'tongue', ss(1., .78, np.hypot(x/.034,(y+.253)/.026))*ss(-.003, .005, h))
        return c
    if part == 'hair':
        return hair(P, N, noise)
    if part == 'ears':
        return ears(P, noise)
    if part == 'body':
        return torso(P, noise)
    if part == 'arms':
        return arms(P, N)
    # 尾は上を向いた一房。先端に細く光を残して、腰の地色から分ける。
    c = mix(COL['shade'], 'rust', ss(.580, .633, z))
    c = mix(c, 'skin', ss(.619, .633, z+.46*x))
    tuft = noise(P*[55, 36, 21])-.5
    c = mix(c, 'apricot', ss(.666, .681, z+.40*x+.022*tuft))
    rim = ss(.72, .18, N[:, 1])*ss(.60, .687, z+.26*x)
    return mix(c, 'sand', .48*rim)


def detail(part, HP, HN, Scales, noise):
    # 平塗りの面を残す。逆光で見える程度の、毛束に沿った細かな筋。
    def surface(q):
        x, y, z = q.T
        strength = {'ears': .00065, 'hair': .0009, 'body': .00047,
                    'tail': .00084, 'arms': .00048, 'head': .00035}.get(part, 0)
        rough = np.full(len(q), .79)
        if part == 'head':
            strength *= ss(-.15, .01, y)
            rough -= .11*ss(.0, .006, eyelids(x, z))*ss(-.12, -.17, y)
        if part == 'ears':
            strength *= ss(-.02, .06, y-.22*(z-1.6))
        stroke = q*[66, 56, 9]
        if part in ('hair', 'ears'):
            stroke[:, 0] -= 19*z
            strength *= 1+1.6*ss(.03, .11, y)
        h = strength * (noise(stroke)-.5)
        return h, np.ones(len(q)), np.full(len(q), .5), rough

    return surface
