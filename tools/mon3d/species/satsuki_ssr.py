"""咲津鬼・北。青白い角と高く結んだ金髪、紺のセーラー服、左腕は金晶を抱く岩の爪。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

import human as H
import ogre
from ogre import Solid
from sculpt import Blade, rot, spline, smoothstep as ss

NAME = 'satsuki_ssr'
MOTION = 'bigclaw'
CRISP = True
EXTRA = {'bound': 1.6, 'glow': .43, 'dim': .61}
SHADE = (.62, .51, .51)
PALETTE = {
    'skin': (255, 191, 159), 'hair': (221, 141, 74), 'honey': (92, 40, 19),
    'sheen': (255, 242, 198), 'horn': (217, 232, 249),
    'navy': (50, 54, 92), 'edge': (22, 24, 49), 'white': (248, 248, 255),
    'red': (204, 19, 36), 'redshade': (104, 6, 17), 'redlight': (254, 67, 59),
    'leather': (87, 42, 34),
    'stone': (139, 116, 105), 'darkstone': (64, 47, 44), 'quartz': (213, 186, 167), 'gold': (234, 160, 46),
}
COL, mix = H.mixer(PALETTE)
TEXEL = {
    'face': 4.8, 'fringe': 1.48, 'mane': 1.15, 'pony': 1.21, 'cap': 1.03,
    'ribbon': 1.45, 'horn': 1.25, 'tie': 1.7, 'collar': 2.0, 'cuff': 1.65,
    'plates': 1.16, 'talon': 1.22, 'rock': .77, 'amber': 1.35, 'hand': 1.45, 'loafersR': 1.06, 'loafersL': 1.06,
    'tunic': 1.03, 'pleats': 1.02, 'legsL': .76, 'legsR': .76,
}

# 前傾して構える brawler 用の立ち幅。右だけ肘を外へ向けて腰に手を添える。
HIP = (.106, .018, 1.046)
KNEE = (.207, -.015, .689)
KNEE_R = (-.173, -.015, .689)
ANKLE = (.369, .034, .139)
ANKLE_R = (-.221, .034, .139)
SHOULDER = (.165, .018, 1.552)
ELBOW = (.238, .037, 1.289)
WRIST = (.308, .071, 1.030)
R_ELBOW = (.334, .055, 1.328)
R_WRIST = (.164, .025, 1.234)


def right(p):
    return (-p[0], p[1], p[2])


BONES = {
    'hips': (None, (0, .018, 1.033), (0, .018, 1.150)),
    'spine': ('hips', (0, .018, 1.150), (0, .015, 1.327)),
    'chest': ('spine', (0, .015, 1.327), (0, .018, 1.562)),
    'neck': ('chest', (0, .018, 1.589), (0, .0, 1.661)),
    'head': ('neck', (0, .0, 1.663), (0, -.01, 1.892)),
    'thighL': ('hips', HIP, KNEE),
    'shinL': ('thighL', KNEE, ANKLE),
    'footL': ('shinL', ANKLE, (.420, -.125, .043)),
    'thighR': ('hips', right(HIP), KNEE_R),
    'shinR': ('thighR', KNEE_R, ANKLE_R),
    'footR': ('shinR', ANKLE_R, (-.273, -.125, .043)),
    'clavL': ('chest', (.05, .018, 1.570), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW),
    'foreL': ('armL', ELBOW, WRIST),
    'handL': ('foreL', WRIST, (.352, .101, .840)),
    'armR': ('clavR', right(SHOULDER), right(R_ELBOW)),
    'foreR': ('armR', right(R_ELBOW), right(R_WRIST)),
    'handR': ('foreR', right(R_WRIST), (-.060, -.058, 1.192)),
    'hair1': ('head', (0, .159, 1.848), (-.072, .211, 1.543)),
    'hair2': ('hair1', (-.072, .211, 1.543), (-.086, .234, 1.213)),
    'skirtL': ('hips', (.095, .041, 1.158), (.164, .053, 1.025)),
}
BONE_R = {**ogre.BONE_R, 'hips': .152, 'thigh': .120, 'shin': .115, 'foot': .069,
          'skirt': .089, 'head': .139, 'hair1': .145, 'hair2': .130,
          'arm': .083, 'fore': .078, 'hand': .094}


def rgb(*c):
    return np.array(c)/255.


def band(h, w, feather=.002):
    return ss(w+feather, w-feather, abs(h))


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Surface(Solid):
    """断面をつないで曲面を張る。半身の左右の端は x=0 で縫い合わせる。"""
    def __init__(self, name, mat, tris, bones=None, **kw):
        super().__init__(name, mat, tris, .00025, bones, **kw)
        self.pieces = []

    def grid(self, g, half=False, loop=False, caps=False, flip=False, sew=False):
        m, n = g.shape[:2]
        i = np.arange(m*n).reshape(m, n)
        if loop:
            i = np.vstack((i, i[:1]))
        if not half:
            i = np.c_[i, i[:, 0]]
        a, b, c, d = (q.ravel() for q in (i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]))
        t = np.vstack((np.c_[a, b, c], np.c_[a, c, d]))
        v = g.reshape(-1, 3)
        if caps:
            ends = g[[0, -1]].mean(axis=1)
            if half:
                ends[:, 0] = 0.
            j = np.full(i.shape[1]-1, len(v))
            t = np.vstack((t, np.c_[i[0, :-1], i[0, 1:], j], np.c_[i[-1, 1:], i[-1, :-1], j+1]))
            v = np.vstack((v, ends))
        if sew:
            # 表面から裏面へ折り返した布・板の両脇を閉じる。
            for j in (0, -1):
                rim = i[:m//2, j]
                other = i[m-1:m//2-1:-1, j]
                edges = np.vstack((np.c_[rim[1:], rim[:-1], other[:-1]],
                                   np.c_[rim[1:], other[:-1], other[1:]]))
                edges = edges[np.any(v[edges, 0] > .0001, axis=1)]
                t = np.vstack((t, edges if j == 0 else edges[:, ::-1]))
        self.pieces.append((v, t[:, ::-1] if flip else t))

    def mesh(self, half=False):
        verts, faces = [], []
        off = 0
        for v, t in self.pieces:
            verts.append(v)
            faces.append(t+off)
            off += len(v)
        return np.vstack(verts), np.vstack(faces)

    def rings(self, profile, half=False, sides=64, steps=6):
        # 上から z, 中心 x, 中心 y, 横半径, 奥行き
        m = len(profile)-1
        z, cx, cy, rx, ry = PchipInterpolator(np.arange(m+1), profile)(np.linspace(0, m, steps*m+1)).T
        a = np.linspace(0, np.pi if half else 2*np.pi, sides, endpoint=half)[None, :]
        x = cx[:, None] + rx[:, None]*np.sin(a)
        y = cy[:, None] - ry[:, None]*np.cos(a)
        g = np.stack((x, y, np.broadcast_to(z[:, None], x.shape)), axis=2)
        if half:
            g[:, [0, -1], 0] = 0.
        self.grid(g, half=half, caps=True)


def tunic():
    # 前身と背をゆったりつなぎ、上着の裾をスカートのウエストにかぶせる。
    p = Surface('tunic', 'navy', 350, ['hips', 'spine', 'chest', 'neck', 'clav'])
    p.rings([
        (1.718, 0, .002, .044, .044), (1.660, 0, .006, .046, .046),
        (1.628, 0, .012, .058, .052), (1.602, 0, .016, .142, .082),
        (1.567, 0, .018, .188, .094), (1.514, 0, .010, .177, .111),
        (1.454, 0, .008, .171, .114), (1.391, 0, .010, .163, .111),
        (1.338, 0, .012, .156, .109), (1.285, 0, .012, .147, .106),
        (1.230, 0, .014, .141, .101), (1.193, 0, .016, .146, .105),
        (1.172, 0, .016, .155, .115), (1.150, 0, .016, .165, .124),
        (1.129, 0, .016, .174, .132), (1.122, 0, .016, .173, .132),
        (1.120, 0, .016, .142, .104), (1.102, 0, .016, .129, .094),
        (1.030, 0, .016, .135, .098),
    ], half=True)
    return p


class Collar(Surface):
    """前はV、肩をまたいで後ろは四角くなるセーラー襟。白線は布端からの距離で描く。"""
    def __init__(self):
        super().__init__('collar', 'navy', 256, ['chest', 'clav', 'neck'])
        # 内縁と外縁を対で指定。外側を少し浮かせて二本の縁取りを肩越しにつなぐ。
        rows = [
            (0, -.121, 1.503, .014, -.120, 1.475),
            (.025, -.111, 1.548, .082, -.106, 1.512),
            (.051, -.084, 1.592, .145, -.077, 1.553),
            (.071, -.040, 1.616, .175, -.034, 1.594),
            (.073, .018, 1.624, .176, .016, 1.615),
            (.057, .068, 1.613, .166, .073, 1.591),
            (0, .110, 1.588, .154, .103, 1.562),
            (0, .131, 1.528, .147, .114, 1.518),
            (0, .144, 1.459, .140, .121, 1.454),
            (0, .141, 1.422, .134, .118, 1.422),
        ]
        q = PchipInterpolator(np.arange(len(rows)), rows)(np.linspace(0, len(rows)-1, 127))
        u = np.linspace(0, 1, 45)[None, :, None]
        g = (1-u)*q[:, None, :3]+u*q[:, None, 3:]
        g[:, :, 2] += .004*np.sin(np.pi*u[:, :, 0])
        n = unit(np.cross(np.gradient(g, axis=1), np.gradient(g, axis=0)))
        # 布の表を外へ向ける。前襟の交点と背中中央は左右を揃える。
        n[g[:, :, 0] < .0001, 0] = 0.
        distance = np.linalg.norm(g - g[:, -1:], axis=2)
        distance = np.minimum(distance, np.linalg.norm(g - g[-1:], axis=2))
        shell = np.vstack((g, (g-.009*n)[::-1]))
        self.tree = cKDTree(shell.reshape(-1, 3))
        self.dist = np.vstack((distance, distance[::-1])).ravel()
        self.grid(shell, half=True, loop=True, flip=True, sew=True)

    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=6)
        w = 1/(d+.0003)**2
        s = np.sum(self.dist[i]*w, 1)/w.sum(1)
        piping = band(s-.014, .0042, .0012) + band(s-.030, .0042, .0012)
        weights = np.zeros((len(P), len(names)))
        weights[:, names.index('white')] = piping
        weights[:, names.index('navy')] = 1-piping
        return weights


def hemline(a):
    # 前後の中心はわずかに下げ、最も短い両脇もひざ下まで覆う。
    return .593+.010*np.sin(a)**2+.0025*np.cos(20*a)-.005*np.cos(4*a)-.004*np.cos(a)


def pleats():
    # 腰の周りはスカートの骨で支え、ひざより下ではすねの動きにも追従する。
    p = Surface('pleats', 'navy', 972, ['hips', 'skirt', 'thigh', 'shin', 'spine'])
    # 箱ひだ。山を広く、谷を細く。裏地まで裾を折り返す。
    a = np.linspace(0, np.pi, 321)
    fold = np.cos(a*20)
    ridge = .002*fold - .008*ss(-.46, -.98, fold)
    hem = hemline(a)
    profile = [
        (1.149, .112, .080, 0), (1.163, .132, .097, 0),
        (1.132, .157, .119, 0), (1.122, .165, .126, 0),
        (1.103, .167, .127, .01), (1.099, .164, .125, .14),
        (1.053, .185, .138, .33), (.980, .215, .153, .48),
        (.877, .250, .170, .67), (.782, .277, .185, .84),
        (.690, .302, .199, .93), (hem+.020, .323, .214, .99),
        (hem, .330, .219, 1), (hem-.002, .324, .213, .81),
        (hem+.021, .309, .198, .42), (.777, .259, .164, .30),
        (.971, .196, .133, .20), (1.094, .145, .106, .08),
    ]
    loops = []
    for z, rx, ry, w in profile:
        x = np.sin(a)*rx*(1+w*ridge/.330)
        y = .017-np.cos(a)*ry*(1+w*ridge/.330)
        loops.append(np.column_stack((x, y, np.broadcast_to(z, x.shape))))
    m = len(loops)
    surface = PchipInterpolator(np.arange(-1, m+2), [loops[-1], *loops, *loops[:2]])(np.arange(0, m, .15))
    p.grid(surface, half=True, loop=True)
    return p


def balance(z, side):
    # 右脚に体重を乗せ、左のつま先をやや遠くへ出す。
    ankle, knee = (ANKLE[0], KNEE[0]) if side == 'L' else (-ANKLE_R[0], -KNEE_R[0])
    return np.interp(z, [.14, .689, .995], [ankle-.298, knee-.189, 0.])


def legs(side):
    # 裾の内側は紺の裏地。白い靴下の口をひざのすぐ下まで伸ばす。
    p = Surface('legs'+side, 'edge', 334, ['hips', 'thigh', 'shin', 'foot'],
                only=True if side == 'L' else 'R')
    p.rings([
        (1.056, .100, .018, .045, .046), (.973, .115, .015, .065, .069),
        (.827, .150, -.004, .068, .071), (.699, .186, -.015, .066, .068),
        (.650, .201, -.006, .065, .067), (.642, .202, -.004, .069, .071),
        (.610, .210, .006, .070, .072), (.605, .211, .007, .067, .069),
        (.566, .220, .018, .070, .072), (.496, .235, .031, .073, .076),
        (.420, .250, .039, .069, .072), (.365, .262, .041, .064, .067),
        (.285, .280, .038, .056, .059), (.178, .293, .034, .046, .050),
        (.139, .298, .031, .047, .052), (.083, .311, .004, .047, .056),
        (.053, .318, -.022, .044, .038),
    ])
    v, _ = p.pieces[0]
    v[:, 0] += balance(v[:, 2], side)
    return p


SHOE = np.array((.298, .034, 0.))
TOE = rot(0, 0, 18)


def loafers(side):
    p = Solid('loafers'+side, 'leather', 202, .0036, ['shin', 'foot'],
              only=True if side == 'L' else 'R')
    def at(x, y, z):
        return SHOE+TOE @ [x, y, z]+[balance(0., side), 0, 0]
    p.box(at(0, .008, .020), (.057, .057, .020), TOE, round=.014, k=.003)
    p.box(at(0, -.051, .037), (.066, .119, .018), TOE, round=.013, k=.006)
    p.box(at(0, -.120, .025), (.065, .063, .024), TOE, round=.023, k=.005)
    p.ball(at(0, .007, .068), (.066, .068, .062), TOE, k=.010)
    p.ball(at(0, -.112, .058), (.070, .086, .045), TOE, k=.014)
    p.ball(at(0, -.061, .090), (.060, .069, .046), TOE @ rot(16), k=.015)
    p.ball(at(0, -.088, .089), (.068, .027, .040), TOE @ rot(16), k=.002)
    p.box(at(0, 0, -.10), (.18, .28, .10), round=.001, k=.001, cut=True)
    return p


def sleeves():
    l = Solid('left', 'navy', 240, .0045, ['clav', 'arm', 'fore'], only=True)
    l.chain([(*SHOULDER, .058), (.191, .025, 1.499, .070),
             (.211, .033, 1.398, .066), (.235, .036, 1.321, .071),
             (*ELBOW, .063), (.251, .046, 1.229, .072),
             (.281, .063, 1.117, .063), (*WRIST, .057)], n=4, k=.014)
    r = Solid('right', 'navy', 304, .0043, ['clav', 'arm', 'fore'], only='R')
    r.chain([(*SHOULDER, .060), (.207, .024, 1.499, .071),
             (.253, .038, 1.427, .067), (.307, .052, 1.366, .064),
             (*R_ELBOW, .064), (.308, .056, 1.291, .067),
             (.244, .040, 1.262, .067), (.214, .034, 1.249, .055),
             (.188, .031, 1.243, .032)], n=3, k=.017)
    # 袖を絞り、袖口は厚みのある筒にする。白線がひじの布に埋もれないようにする。
    c = Surface('cuff', 'navy', 92, bone='fore', only='R')
    c.rings([(.031, 0, 0, .050, .050), (.027, 0, 0, .054, .054),
             (-.024, 0, 0, .052, .052), (-.030, 0, 0, .048, .048)], sides=26)
    v, _ = c.pieces[0]
    v[:] = v@CUFF_ROT.T+CUFF
    return [l, r, c]


CUFF_DIR = unit(np.array([.92, .23, .38]))
CUFF = np.array(R_WRIST)+.012*CUFF_DIR
CUFF_X = unit(np.cross(CUFF_DIR, [0, 0, 1]))
CUFF_ROT = np.column_stack((CUFF_X, np.cross(CUFF_DIR, CUFF_X), CUFF_DIR))


def hand():
    p = Solid('hand', 'skin', 226, .0023, bone='hand', only='R')
    p.chain([(*R_WRIST, .030), (.131, .000, 1.223, .031),
             (.108, -.022, 1.216, .028)], n=3, k=.008)
    p.ball((.112, -.014, 1.219), (.041, .019, .037), rot(-13, -22, 28), k=.010)
    for j in range(4):
        x, z = .086+.009*j, 1.228-.016*j
        y = -.031+.003*j
        dx = [.057, .061, .056, .045][j]
        p.chain([(x, y, z, .010), (x-.55*dx, y-.022, z-.007-.003*j, .009),
                 (x-dx, y-.035, z-.029-.004*j, .0065)], n=3, k=.003)
    p.chain([(.124, -.014, 1.229, .016), (.096, -.029, 1.247, .012),
             (.068, -.047, 1.251, .011), (.048, -.058, 1.238, .008)], n=3, k=.004)
    return p


def face():
    p = Solid('face', 'skin', 414, .0023, bone='head')
    p.ball((0, .0, 1.804), (.111, .113, .131))
    p.ball((0, -.037, 1.746), (.098, .093, .082), k=.037)
    p.ball((0, -.070, 1.694), (.059, .052, .041), k=.030)
    p.ball((0, -.081, 1.670), (.026, .031, .018), k=.027)
    p.ball((0, -.128, 1.719), (.008, .010, .011), k=.010)
    p.add(Blade((.095, -.010, 1.749), (.225, .024, 1.798),
                .040, .001, .021, .001, (.25, -1, 0)), k=.009, mirror=True)
    p.ball((.161, -.003, 1.772), (.052, .013, .013), rot(0, -20, 18),
           k=.004, cut=True, mirror=True)
    # 髪の中に隠れる面を省き、その分を目・口・耳の解像度に回す。
    p.box((0, .557, 1.75), (.5, .5, .4), round=.001, k=.002, cut=True)
    return p


def horns():
    p = Surface('horn', 'horn', 160, bone='head')
    p.rings([(2.013, .111, -.074, .001, .001), (1.962, .113, -.109, .010, .011),
             (1.901, .091, -.137, .016, .018), (1.840, .066, -.153, .020, .023),
             (1.812, .058, -.146, .020, .021), (1.792, .056, -.119, .013, .014)], sides=24)
    return p


def cap():
    p = Solid('cap', 'hair', 282, .0036, bone='head')
    p.ball((0, .011, 1.805), (.129, .132, .143))
    p.ball((0, .049, 1.776), (.135, .105, .111), k=.024)
    p.ball((0, -.134, 1.725), (.118, .128, .105), k=.006, cut=True)
    # 後頭部では結び目の上を丸く盛り上げる。
    p.ball((0, .099, 1.960), (.076, .064, .064), rot(20), k=.016)
    return p


class Strands(ogre.Locks):
    """曲がる束に沿って、細い金の筋と茶色い谷を重ねる。"""
    def lock(self, *rows, normal=(0, 1, 0), center=False):
        self.curves.append((spline(rows, 14), np.array(normal), center))

    def individual(self, counts):
        # 重なった束の色を隣へ拾わないよう、一本ずつ独立した断面と法線で焼く。
        assert len(counts) == len(self.curves)
        for j, (curve, count) in enumerate(zip(self.curves, counts)):
            lock = Strands(self.name, count, bone=self.bone, bones=self.bones, only=self.only)
            lock.curves = [curve]
            lock.phase = j*2.18
            yield lock

    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=14)
        w = 1/(d*d+.000016)
        tex = self.uvs[i]
        w *= tex[:, :, 2] == tex[:, :1, 2]
        u, t, seed = (np.sum(w[:, :, None]*tex, 1)/w.sum(1)[:, None]).T
        seed += getattr(self, 'phase', 0.)
        s = u+.104*np.sin(t*7+seed)+.083*np.cos(seed*5+t*11)
        # 束の曲がりに沿って、長い明部を細い反射が横切る。
        grain = np.cos(21*s+1.4*np.sin(8*s+seed)+t*7)
        glint = ss(.42, .012, abs(s+.15))+.54*ss(.15, .009, abs(s-.59))
        crown = .5+.5*np.cos(18*t+seed+.9*u)
        reflected = ss(.063, .002, abs(.46-t+.07*np.sin(6*u+seed)+.08*np.sin(seed)))
        ridge = .13*ss(-.3, .93, grain)+.59*glint+.28*ss(.115, .010, abs(s+.63))
        dark = .81*ss(.60, 1., abs(u))+.46*ss(.179, .013, abs(s-.29))
        dark += .29*ss(.123, .00, abs(s+.48))+.15*ss(-.4, -.98, grain)
        dark *= 1-.38*crown-.12*reflected
        light = ridge*(.34+.8*crown**2)+.29*reflected
        shade = np.minimum(.95, dark)
        shine = np.minimum(light, 1-shade)
        out = np.zeros((len(P), len(names)))
        out[:, names.index('hair')] = 1-shade-shine
        out[:, names.index('honey')] = shade
        out[:, names.index('sheen')] = shine
        return out


def fringe():
    # 前髪は目の間で一度だけ左右に割る。
    p = Strands('fringe', 246, only=True, bone='head')
    p.lock((.002, .008, 1.941, .020, .012), (-.014, -.093, 1.906, .048, .023),
           (-.008, -.137, 1.831, .041, .024), (.002, -.148, 1.786, .019, .016),
           (.009, -.144, 1.756, .001, .002), normal=(0, -1, .4))
    p.lock((.006, -.027, 1.934, .021, .014), (.029, -.105, 1.897, .031, .022),
           (.043, -.132, 1.839, .026, .021), (.040, -.145, 1.777, .001, .001),
           normal=(0, -1, .4))
    p.lock((-.014, -.035, 1.936, .021, .014), (-.052, -.098, 1.887, .026, .021),
           (-.053, -.136, 1.818, .023, .014), (-.038, -.139, 1.785, .001, .001),
           normal=(0, -1, .4))
    return p.individual([116, 72, 62])


def mane():
    p = Strands('mane', 928, bone='head')
    # 目尻から頬に沿う束、耳の上下から外にはねる短い束。
    p.lock((.023, -.036, 1.937, .017, .014), (.086, -.084, 1.884, .038, .027),
           (.113, -.090, 1.800, .032, .026), (.104, -.106, 1.730, .021, .019),
           (.077, -.115, 1.687, .001, .001), normal=(.65, -.9, .3))
    p.lock((.066, -.024, 1.904, .029, .023), (.102, -.049, 1.829, .035, .033),
           (.126, -.055, 1.756, .028, .022), (.166, -.052, 1.720, .015, .013),
           (.195, -.049, 1.735, .001, .001))
    p.lock((.041, .027, 1.938, .015, .009), (.097, -.009, 1.901, .029, .021),
           (.146, -.018, 1.866, .017, .014), (.179, -.009, 1.870, .001, .001))
    p.lock((.077, .017, 1.887, .022, .018), (.128, -.013, 1.841, .030, .023),
           (.162, -.025, 1.814, .016, .013), (.191, -.018, 1.826, .001, .001))
    p.lock((.119, .049, 1.776, .024, .017), (.143, .030, 1.712, .032, .027),
           (.181, .014, 1.676, .022, .018), (.225, -.002, 1.696, .001, .001))
    p.lock((.108, .022, 1.744, .021, .020), (.105, -.019, 1.685, .033, .029),
           (.083, -.051, 1.647, .026, .023), (.090, -.078, 1.612, .014, .013),
           (.116, -.087, 1.593, .001, .001))
    p.lock((.102, .074, 1.760, .029, .018), (.130, .069, 1.690, .041, .028),
           (.176, .048, 1.638, .024, .022), (.214, .039, 1.644, .001, .001))
    return p.individual([202, 156, 90, 88, 110, 170, 108])


def pony():
    p = Strands('pony', 1210, only=True, bones=['head', 'hair1', 'hair2'])
    # 後ろから右へ流す大きな束。左襟の角を見せ、毛先は腰帯のすぐ上で返す。
    p.lock((0, .123, 1.932, .045, .024), (-.022, .168, 1.889, .086, .057),
           (-.058, .182, 1.771, .113, .069), (-.126, .190, 1.658, .105, .068),
           (-.120, .205, 1.547, .092, .062), (-.091, .211, 1.450, .076, .048),
           (-.135, .211, 1.350, .046, .033), (-.116, .192, 1.293, .001, .001))
    p.lock((.026, .169, 1.953, .029, .026), (.053, .196, 1.836, .046, .041),
           (.025, .206, 1.733, .058, .038), (-.009, .215, 1.653, .041, .025),
           (.062, .209, 1.535, .002, .001))
    p.lock((.008, .185, 1.941, .022, .015), (.018, .234, 1.876, .066, .046),
           (-.029, .268, 1.761, .064, .040), (-.011, .289, 1.671, .043, .032),
           (.049, .291, 1.596, .025, .020), (.039, .273, 1.537, .015, .011),
           (-.023, .237, 1.518, .002, .002))
    p.lock((-.009, .189, 1.934, .025, .016), (-.090, .217, 1.843, .053, .041),
           (-.158, .239, 1.740, .056, .039), (-.162, .245, 1.632, .047, .033),
           (-.135, .267, 1.553, .029, .021), (-.179, .267, 1.491, .001, .002))
    p.lock((-.040, .229, 1.851, .030, .022), (-.081, .246, 1.734, .074, .049),
           (-.071, .252, 1.613, .081, .052), (-.123, .273, 1.504, .064, .045),
           (-.213, .264, 1.417, .033, .025), (-.197, .235, 1.346, .020, .014),
           (-.116, .243, 1.338, .002, .002))
    p.lock((-.068, .208, 1.660, .035, .026), (-.064, .249, 1.550, .051, .038),
           (-.021, .282, 1.465, .043, .030), (-.076, .280, 1.372, .039, .027),
           (-.077, .247, 1.316, .029, .021), (-.042, .235, 1.251, .016, .011),
           (-.094, .240, 1.218, .001, .001))
    # 端に光を拾う細い遊び毛。太い房から一旦離れ、先で内に巻く。
    p.lock((-.057, .142, 1.885, .021, .017), (-.156, .153, 1.769, .034, .024),
           (-.258, .165, 1.711, .024, .019), (-.308, .168, 1.632, .016, .014),
           (-.284, .172, 1.551, .012, .010), (-.259, .180, 1.516, .001, .001))
    p.lock((-.129, .177, 1.763, .021, .019), (-.185, .193, 1.637, .032, .026),
           (-.251, .205, 1.553, .017, .014), (-.235, .205, 1.488, .009, .009),
           (-.198, .199, 1.472, .001, .001))
    p.lock((-.113, .212, 1.550, .019, .016), (-.063, .218, 1.491, .030, .023),
           (.010, .234, 1.431, .014, .012), (.001, .230, 1.370, .009, .009),
           (-.044, .228, 1.347, .001, .001))
    p.lock((-.102, .105, 1.784, .031, .021), (-.146, .117, 1.701, .046, .027),
           (-.246, .125, 1.638, .039, .029), (-.280, .130, 1.553, .022, .017),
           (-.321, .154, 1.520, .011, .010), (-.364, .168, 1.532, .001, .001))
    p.lock((-.069, .219, 1.550, .030, .020), (-.036, .216, 1.443, .034, .025),
           (-.060, .212, 1.347, .026, .018), (-.037, .216, 1.286, .016, .012),
           (.019, .215, 1.289, .001, .001))
    p.lock((-.149, .140, 1.687, .028, .021), (-.224, .140, 1.596, .049, .035),
           (-.256, .148, 1.480, .041, .030), (-.203, .148, 1.373, .033, .022),
           (-.149, .134, 1.326, .002, .002))
    return p.individual([148, 84, 180, 108, 166, 170, 80, 72, 62, 92, 68, 90])


class Silk(ogre.Locks):
    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=8)
        w = 1/(.000006+d*d)
        a = self.uvs[i]
        w *= a[:, :, 2] == a[:, :1, 2]
        u, t, k = (np.sum(a*w[:, :, None], 1)/w.sum(1)[:, None]).T
        s = u-.2*np.sin(t*4+k)
        groove = .86*ss(.43, .0, abs(s-.09))*ss(.91, .35, t)
        shadow = np.minimum(.98, groove+.72*ss(.63, .995, abs(u)))
        sheen = np.minimum(1-shadow, .62*ss(.31, .02, abs(s+.35))+.26*ss(.22, .02, abs(s-.48)))
        weights = np.zeros((len(P), len(names)))
        weights[:, names.index('red')] = 1-shadow-sheen
        weights[:, names.index('redshade')] = shadow
        weights[:, names.index('redlight')] = sheen
        return weights


def silk():
    # 赤い髪紐。輪と垂れを分け、輪の奥は髪が見えるようにする。
    p = Silk('ribbon', 244, bone='head')
    p.lock((.0, .195, 1.961, .014, .008), (.071, .158, 1.981, .012, .006),
           (.114, .119, 1.973, .012, .007), (.124, .111, 1.948, .010, .006),
           (.091, .133, 1.930, .009, .006), (.014, .180, 1.955, .009, .006))
    p.lock((.018, .161, 1.958, .009, .007), (.084, .139, 1.927, .014, .007),
           (.143, .103, 1.904, .015, .007), (.176, .091, 1.866, .013, .006))
    p.lock((0, .191, 1.980, .012, .012), (0, .202, 1.961, .020, .019),
           (0, .174, 1.941, .012, .011), center=True)
    t = Silk('tie', 246, bone='chest')
    t.lock((.124, -.081, 1.553, .008, .008), (.093, -.112, 1.502, .024, .014),
           (.054, -.131, 1.478, .021, .013), (.011, -.139, 1.468, .013, .011))
    t.lock((.010, -.133, 1.465, .013, .010), (.042, -.143, 1.416, .035, .015),
           (.062, -.134, 1.363, .029, .011), (.069, -.113, 1.310, .001, .002))
    t.lock((0, -.136, 1.488, .016, .014), (0, -.143, 1.465, .023, .020),
           (0, -.137, 1.442, .014, .010), center=True)
    return [p, t]


ROCK_BONES = ['fore', 'hand']


def arm_line(z):
    return np.interp(z, [.60, .96, 1.175, 1.305], [.016, .041, .023, .008])


class Plates(Surface):
    """腕の芯に石片を一枚ずつ巻く。先端と付け根に段差を付ける。"""
    def __init__(self):
        super().__init__('plates', 'stone', 516, ROCK_BONES, only=True)
        self.uv = []
        for row, (n, height, phase) in enumerate(((5, .815, .47), (6, .930, .0), (7, 1.027, .34))):
            for j in range(n):
                self.tile(row, height, phase+j*2*np.pi/n, np.pi/n)
        v, _ = self.mesh()
        self.tree = cKDTree(v)
        self.uv = np.vstack(self.uv)

    def tile(self, row, height, az, half):
        # 各石片は左右を芯へ潜らせ、稜の両側で幅と長さを変える。
        u = np.linspace(-1., 1., 13)[None, :]
        t = np.array([1., .88, .62, .32, .12, 0.])[:, None]
        length = (.142, .162, .202)[row]+.023*np.cos(az*4+row)
        a = az + .095*t + half*u*(1.02-.70*t**3)
        tip = np.abs(u+.16*np.sin(az*4))
        z = height+.011*np.sin(az*5)+t*length - .051*tip*(.79+.3*t)
        x, y, rx, ry = stone_section(z)
        lift = .024+.009*t-.031*tip**1.65-.026*ss(.20, .0, t)
        outer = np.stack((x+(rx+lift)*np.sin(a), y-(ry+lift)*np.cos(a), z), 2)
        # 裏面は芯に沈む一点へ閉じ、面数を石片の表に配分する。
        self.grid(outer, half=True)
        v, faces = self.pieces[-1]
        idx = np.arange(len(v)).reshape(z.shape)
        rim = np.r_[idx[0, :-1], idx[:-1, -1], idx[-1, :0:-1], idx[:0:-1, 0]]
        cx, cy, rx, ry = stone_section(height+.06)
        pole = (cx+.58*rx*np.sin(az), cy-.58*ry*np.cos(az), height+.054)
        base = np.c_[rim, np.roll(rim, -1), np.full(len(rim), len(v))]
        self.pieces[-1] = np.vstack((v, pole)), np.vstack((faces, base))
        front = np.stack(np.broadcast_arrays(u, t), 2)
        self.uv.append(np.vstack((front.reshape(-1, 2), [1., 0.])))

    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=4)
        w = 1/(.000012+d*d)
        u, t = (np.sum(self.uv[i]*w[:, :, None], 1)/w.sum(1)[:, None]).T
        edge = .74*ss(.51, .95, abs(u))+.78*ss(.27, .08, t)
        bright = .46*ss(.46, .0, abs(u-.14))+.35*ss(.28, .04, abs(t-.75))
        dark = np.minimum(1, edge)
        shine = np.minimum(1-dark, bright)
        a = np.zeros((len(P), len(names)))
        a[:, names.index('stone')] = 1-dark-shine
        a[:, names.index('darkstone')] = dark
        a[:, names.index('quartz')] = shine
        return a


def stone_section(z):
    profile = np.array([
        (.758, .335, .104, .062, .091), (.810, .328, .105, .079, .115),
        (.860, .317, .105, .091, .116), (.936, .301, .094, .085, .094),
        (1.051, .274, .072, .079, .082), (1.166, .256, .057, .066, .069),
        (1.260, .249, .047, .058, .059),
    ])
    x, y, rx, ry = (np.interp(z, profile[:, 0], axis) for axis in profile.T[1:])
    return x+arm_line(z), y, rx, ry


class Talon(Surface):
    """節のくびれを持つ石の指。最後の一節は稜を曲げたまま一点に絞る。"""
    def __init__(self, path, tris):
        super().__init__('talon', 'stone', tris, ROCK_BONES, only=True)
        path = np.array(path)
        t = np.linspace(0, 4, 73)
        line = PchipInterpolator(np.arange(5), path)(t)
        p = line[:, :3]
        p[:, 0] += arm_line(p[:, 2])
        axis = unit(np.gradient(p, axis=0))
        side = unit(np.cross(axis, [0., 1., 0.]))
        across = np.cross(side, axis)
        joint = abs(t-t.round())
        width = line[:, 3]*(.77+.23*ss(.01, .23, joint))
        theta = np.arange(18)*np.pi/9
        radius = width[:, None]*(1+.075*np.cos(6*theta))
        g = p[:, None, :] + (radius*np.cos(theta))[:, :, None]*side[:, None, :]
        g += (.86*radius*np.sin(theta))[:, :, None]*across[:, None, :]
        self.grid(g, caps=True)
        self.tree = cKDTree(p)

    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=5)
        w = 1/(d+.0001)**4
        t = np.sum(i*w, 1)/w.sum(1)/18
        joint = abs(t-t.round())
        dark = .97*ss(.17, .046, joint)*ss(3.78, 3.46, t)
        out = np.zeros((len(P), len(names)))
        out[:, names.index('darkstone')] = dark
        out[:, names.index('stone')] = 1-dark
        return out


def stone_hand():
    core = Surface('rock', 'darkstone', 144, ROCK_BONES, only=True)
    core.rings([(z, *stone_section(z)) for z in (1.186, 1.112, 1.051, .936, .86, .81, .780)],
               sides=32, steps=3)
    fingers = []
    # 背面でも指が重なりきらないよう、小指へ向かって曲げ幅と長さを変える。
    for j, (curl, end) in enumerate([(.066, .535), (.106, .608), (.123, .689), (.109, .763)]):
        off = j-1.5
        y = .105+.057*off
        x = .340-.020*off-.005*off*off
        z = .803+.009*off*off
        length = z-end
        fingers.append(Talon([
            (x-.003, y, z+.040, .040), (x+.024, y+.003*off, z-.24*length, .037),
            (x+.004, y+.008*off, z-.52*length, .032),
            (x-.44*curl, y+.009*off, z-.78*length, .026),
            (x-curl, y+.014*off, end, .0012),
        ], 116))
    thumb = Talon([
        (.298, .055, .980, .065), (.243, .002, .901, .057),
        (.213, -.032, .831, .047), (.198, -.044, .764, .033),
        (.197, -.054, .715, .001),
    ], 144)
    return [core, Plates(), thumb, *fingers]


def crystals():
    # 縦に伸びた六面の稜線。先端に向かって扇状に開く。
    p = Surface('amber', 'gold', 238, ROCK_BONES, only=True)
    spikes = [
        ((.210, .033, 1.038), (.156, -.056, 1.292), .038),
        ((.262, -.005, 1.048), (.199, -.060, 1.277), .039),
        ((.313, .020, 1.058), (.274, -.005, 1.314), .033),
        ((.343, .082, 1.031), (.355, .086, 1.247), .037),
        ((.316, .129, 1.049), (.292, .181, 1.310), .036),
        ((.260, .147, 1.047), (.214, .179, 1.272), .041),
        ((.217, .104, 1.028), (.128, .122, 1.239), .038),
        ((.361, .067, .941), (.394, .047, 1.093), .028),
        ((.365, .097, .857), (.426, .065, .986), .030),
        ((.327, .190, .839), (.371, .239, .960), .031),
        ((.293, .005, .854), (.303, -.047, .968), .024),
    ]
    a = np.arange(6)*np.pi/3
    for i, (start, end, r) in enumerate(spikes):
        start, end = np.array(start), np.array(end)
        axis = unit(end-start)
        base = unit(np.cross(axis, [.6, 1., 0]))
        tangent = np.cross(axis, base)
        d = np.outer(np.cos(a+i), base)+np.outer(np.sin(a+i), tangent)
        g = np.array([start+(end-start)*t+d*r*w for t, w in
                      ((1, .018), (.46, .86), (.16, .72), (0, .25))])
        g[:, :, 0] += arm_line(g[:, :, 2])
        p.grid(g, caps=True)
    return p


# 前傾姿勢でも顎が埋まらないよう、頸の上端で顔を少し起こす。
PIVOT = np.array([0., 0., 1.80])
LIFT = np.array([0., 0., .012])
NOD = rot(-7)


def head_local(P):
    return (P-PIVOT-LIFT)@NOD+PIVOT


class Headpiece(Solid):
    def __init__(self, part):
        super().__init__(part.name, part.mat, part.tris, part.voxel, bone='head', only=part.only)
        self.source = part

    def mesh(self, half=False):
        v, t = self.source.mesh(half)
        return (v-PIVOT)@NOD.T+PIVOT+LIFT, t

    def material_weights(self, P, names):
        return self.source.material_weights(head_local(P), names)


def parts():
    ribbon, tie = silk()
    head = [Headpiece(p) for p in (face(), horns(), cap(), *fringe(), *mane(), ribbon)]
    return [tunic(), Collar(), pleats(), legs('L'), legs('R'), loafers('L'), loafers('R'),
            *sleeves(), hand(), *head, *pony(), tie, *stone_hand(), crystals()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def face_color(P, C):
    x, y, z = P.T
    f = ss(-.052, -.090, y)
    # 耳輪は明るく、くぼみと耳の奥に赤みを入れる。
    a = z-1.772-.36*(x-.160)
    ear = ss(.112, .135, x)*ss(.216, .188, x)
    C = mix(C, rgb(206, 91, 74), ear*ss(.026, .003, abs(a))*.78)
    C = mix(C, rgb(128, 51, 39), ear*ss(.012, .001, abs(a-.008))*ss(.021, -.002, y)*.64)
    C = mix(C, rgb(255, 232, 215), ear*ss(.013, .001, abs(a-.019))*.88)
    C = mix(C, rgb(202, 111, 73), f*(.52*ss(1.775, 1.820, z)+.30*ss(.063, .111, x)))
    C = mix(C, rgb(255, 222, 196), f*.58*ss(.081, .014, x)*ss(1.791, 1.706, z))
    cheek = np.hypot((x-.061)/.047, (z-1.731)/.028)
    C = mix(C, rgb(252, 90, 92), .70*ss(1.17, .12, cheek)*f)
    C = mix(C, rgb(253, 109, 93), .47*ss(.023, .003, np.hypot(x, z-1.723))*f)
    C = mix(C, rgb(155, 62, 52), .72*ss(.006, .001, np.hypot(x, z-1.710))*f)
    C = mix(C, rgb(255, 241, 204), f*ss(.005, .002, np.hypot(x, (z-1.722)*.68)))
    # 目頭はやや下、上まぶたは緩い弧。瞳の上端を隠し、下に蜂蜜色の反射を置く。
    u = (x-.048)/.028
    top = 1.773+.0006*u-.0125*u*u
    bot = 1.748+.0005*u+.010*u*u
    eyes = ss(1.04, .94, abs(u))*f*ss(-.0011, .0011, top-z)*ss(-.0011, .0011, z-bot)
    C = mix(C, rgb(183, 95, 77), .42*f*ss(.014, .002, abs(z-top-.006))*ss(1.4, .92, abs(u)))
    C = mix(C, rgb(255, 249, 236), eyes)
    C = mix(C, rgb(154, 126, 143), .74*eyes*ss(.010, .001, top-z))
    a, b = (x-.0465)/.0153, (z-1.762)/.0147
    r = np.hypot(a, b)
    iris = eyes*ss(1.04, .94, r)
    C = mix(C, rgb(247, 177, 63), iris)
    C = mix(C, rgb(84, 40, 16), iris*ss(-.55, .38, b))
    C = mix(C, rgb(61, 27, 14), iris*ss(.73, 1., r))
    C = mix(C, rgb(43, 18, 14), iris*ss(1.1, .84, np.hypot(a/.40, (b-.07)/.58)))
    C = mix(C, rgb(255, 222, 110), iris*ss(.24, .05, abs(r-.64))*ss(-.1, -.46, b))
    for dx, dz, radius in ((-.40, .25, .235), (.43, -.43, .121)):
        C = mix(C, np.ones(3), iris*ss(radius+.06, radius-.03, np.hypot(a-dx, b-dz)))
    ink = rgb(40, 14, 20)
    th = .0038+.0017*u
    C = mix(C, ink, f*ss(-1.12, -.92, u)*ss(1.15, .98, u)*band(z-top-th*.46, th, .0009))
    for h, slope, w, end in ((1.768, .011, .0040, 1.45), (1.764, .001, .0031, 1.31)):
        C = mix(C, ink, f*ss(.57, .84, u)*ss(end, end-.08, u)*
                band(z-h-slope*(u-.85), w*ss(end, .85, u), .00085))
    C = mix(C, rgb(101, 47, 34), f*.76*ss(.18, .79, u)*ss(1.09, .96, u)*band(z-bot, .00135, .0009))
    C = mix(C, rgb(130, 62, 43), .61*f*ss(.97, .68, abs(u))*band(z-top-.011, .00105, .0008))
    C = mix(C, rgb(124, 62, 32), f*ss(1.22, .87, abs(u))*band(z-1.793+.004*u*u+.003*u, .0029-.0012*u))
    # 細い口角の笑み。下唇の中央だけに光を残す。
    smile = z-1.689-.0052*(x/.022)**2
    C = mix(C, rgb(225, 108, 93), .65*f*ss(.026, .014, x)*band(smile+.002, .0038))
    C = mix(C, rgb(133, 51, 46), f*ss(.025, .021, x)*band(smile, .00165+.0008*ss(.013, .022, x), .0009))
    return mix(C, rgb(255, 240, 211), .9*f*ss(.012, .004, x)*band(smile+.006, .0016))


def hair_color(part, P, N, C):
    x, y, z = P.T
    if part == 'cap':
        a = np.arctan2(x, .017-y)
        line = a*28+1.5*np.sin(a*5)+z*18
        C = mix(C, COL['honey'], .32*ss(.15, 1., np.cos(line))+.23*ss(1.93, 1.78, z))
        C = mix(C, COL['sheen'], .56*ss(-.5, -1., np.cos(line))*ss(1.85, 2.02, z))
    shadow = .31*ss(.16, -.83, N[:, 2])+.24*ss(1.81, 1.50, z)*ss(.24, .12, y)
    C = mix(C, COL['honey'], shadow)
    C = mix(C, COL['sheen'], .16*ss(.08, .8, N[:, 2]))
    z0 = 1.867+.009*np.sin(71*x+11*y)+.010*np.cos(125*x)
    C = mix(C, rgb(255, 245, 217), .68*ss(.021, .002, abs(z-z0))*ss(.012, -.104, y))
    return C


def cloth_color(part, P, N, C, noise):
    x, y, z = P.T
    # 身頃と袖の張力に沿うしわ。襟と袖の白線には入れない。
    if part == 'collar':
        return mix(C, rgb(90, 91, 141), .15*ss(.10, .62, N[:, 2])*(C[:, 0] < .4))
    if part == 'cuff':
        h = (P-CUFF)@CUFF_DIR
        C = mix(C, COL['edge'], .76*ss(.016, .028, abs(h)))
        return mix(C, COL['white'], band(abs(h)-.009, .0042, .0014))
    wave = noise(P*[15, 14, 22])
    C = mix(C, rgb(80, 82, 129), .33*ss(-.28, .71, N[:, 2])+.15*wave)
    C = mix(C, COL['edge'], .54*ss(.08, -.71, N[:, 2]))
    if part in ('left', 'right'):
        # 肘の内側へ集まる布。袖の向きごとに折り返す場所を変える。
        cx = .317 if part == 'right' else .243
        h = z-1.326-.26*(x-cx)+.032*np.sin(24*y+9*x)
        folds = h-.016*np.sin(x*33+13*y)+.021*(wave-.5)
        for off, slope, width, reach in [(-.062, .53, .010, .061), (-.013, -.28, .007, .093),
                                         (.031, .22, .009, .076), (.111, -.47, .012, .078)]:
            k = folds-off-slope*(x-cx)
            fall = ss(reach, .015, abs(x-cx+.016))
            C = mix(C, rgb(22, 23, 50), .63*fall*ss(width*1.52, .001, abs(k)))
            C = mix(C, rgb(86, 87, 127), .55*fall*ss(width*1.95, .002, abs(k+.013)))
        C = mix(C, rgb(28, 28, 51), .36*ss(.17, .03, abs(z-1.426))*ss(.31, -.62, N[:, 0]))
        return mix(C, COL['edge'], .47*band(x-.165-.38*(1.56-z)-.009*np.sin(47*y), .003, .003)*ss(1.46, 1.55, z))
    if part == 'tunic':
        C = mix(C, rgb(244, 171, 138), ss(1.621, 1.634, z))
        # 腰に手を添えたときに寄る浅いしわと濃紺の縫い代。
        h = z-1.226+.19*x-.011*np.cos(y*44)-.012*(wave-.5)
        for k, size in ((h, .42), (h-.063-.24*x, .32), (h-.104+.20*x, .26)):
            fade = size*ss(.008, .132, x)
            C = mix(C, COL['edge'], fade*ss(.019, .001, abs(k)))
            C = mix(C, rgb(90, 92, 135), .68*fade*ss(.024, .002, abs(k-.015)))
        C = mix(C, rgb(30, 32, 63), .44*ss(1.156, 1.130, z))
        C = mix(C, rgb(85, 86, 124), .55*band(z-1.144, .0025))
        return mix(C, COL['edge'], .62*band(z-1.138, .0025)+.56*ss(1.134, 1.123, z))
    # 立体のひだに沿って暗い谷、片側にだけ細く光の返る折り目を入れる。
    aspect = np.interp(z, [.59, .78, .88, .98, 1.05, 1.13], [1.51, 1.50, 1.47, 1.41, 1.34, 1.32])
    a = np.arctan2(x, (.017-y)*aspect)
    w = np.cos(20*a)
    pleat = ss(1.105, 1.069, z)
    C = mix(C, rgb(62, 65, 101), (.31+.22*ss(.98, .635, z))*pleat)
    C = mix(C, rgb(17, 17, 39), pleat*(.12*ss(.6, -.94, w)+.72*ss(-.65, -.99, w)))
    C = mix(C, rgb(91, 93, 138), .27*pleat*ss(.43, .06, abs(np.cos(10*a+.50))))
    light = .794+.022*np.cos(a*4)+.054*np.cos(a*2)
    C = mix(C, rgb(93, 94, 137), .22*ss(.136, .006, abs(z-light))*ss(-.85, .16, w))
    depth = z-hemline(a)
    C = mix(C, COL['edge'], .67*ss(.011, .001, depth)+.45*ss(1.082, 1.109, z))
    C = mix(C, rgb(38, 40, 74), .85*ss(1.095, 1.103, z))
    C = mix(C, rgb(88, 90, 132), .38*band(depth-.014, .0025))
    # 脚を上げた時に見える裏地。裾を折り返した内側へ向けて光を弱める。
    facing = N[:, 0]*np.sin(a)-N[:, 1]*np.cos(a)
    lining = ss(-.08, -.70, facing)*ss(.003, .025, depth)
    return mix(C, rgb(21, 23, 49), .76*lining)


def leg_color(P, N, C):
    x, y, z = P.T
    cx = np.interp(z, [.139, .42, .689], [.303, .250, .189])
    cy = np.interp(z, [.139, .42, .566, .689], [.034, .039, .018, -.015])
    a = np.arctan2(x-cx, cy-y)
    h = z-.400-.173*(x-cx)      # 靴下の口はふくらはぎ
    # 靴下は白いリブと折り返しをひと続きに。裏地の下まで重ねる。
    rib = .5+.5*np.cos(a*36)
    sock = rgb(243, 243, 253)*(1-(.033+.055*ss(-.044, -.034, h))*rib)[:, None]
    sock = mix(sock, rgb(166, 172, 203), .68*band(h+.037, .0027)+.43*band(h+.006, .002))
    sock = mix(sock, rgb(158, 161, 190), .62*ss(.199, .106, z)+.56*ss(.499, .634, z))
    sock = mix(sock, rgb(161, 166, 193), .37*ss(.40, 1., abs(np.sin(a))))
    # 踝で靴下が曲がる位置に沿って短いしわを重ねる。
    bend = z-.165-.022*np.sin(a)+.014*np.cos(2*a)
    shade = ss(.085, .01, abs(bend))*ss(.20, .90, abs(np.cos(a)))
    sock = mix(sock, rgb(147, 151, 177), .32*shade*ss(.06, .85, np.sin(175*bend)))
    skin = mix(np.tile(COL['skin'], (len(P), 1)), rgb(214, 132, 98), .55*ss(.35, .95, abs(N[:, 0])) + .30*ss(.012, .0, h))
    skin = mix(skin, rgb(222, 146, 110), .35*ss(.05, .0, abs(z-.60))*ss(.4, 1., -np.cos(a)))
    C = mix(C, skin, ss(.690, .680, z))
    return mix(C, sock, ss(.003, -.003, h))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'face':
        return face_color(head_local(P), C)
    if part in ('fringe', 'mane', 'cap', 'pony'):
        return hair_color(part, P, N, C)
    if part == 'horn':
        u = N[:, 0]-.15*np.cos((z-1.75)*16)
        C = mix(C, rgb(108, 149, 183), .9*ss(1.910, 1.794, z)+.24*ss(.46, .85, u))
        C = mix(C, rgb(254, 252, 255), .75*ss(1.85, 1.982, z))
        return mix(C, np.ones(3), .72*ss(.25, .04, abs(u+.35))*ss(1.80, 1.86, z))
    if part in ('tunic', 'collar', 'pleats', 'left', 'right', 'cuff'):
        return cloth_color(part, P, N, C, noise)
    if part.startswith('legs'):
        return leg_color(np.c_[x-balance(z, part[-1]), y, z], N, C)
    if part.startswith('loafers'):
        u, v, _ = ((P-SHOE-[balance(0., part[-1]), 0., 0.])@TOE).T
        sole = .038-.014*ss(-.065, -.112, v)
        edge = np.hypot(u/.055, (v+.104)/.074)
        C = mix(C, rgb(48, 23, 21), .65*ss(.01, -.67, N[:, 2]))
        C = mix(C, rgb(140, 74, 60), .55*ss(.3, .92, N[:, 2]))
        C = mix(C, rgb(44, 21, 23), ss(.003, -.003, z-sole)+.9*band(edge-1, .047, .032)*ss(-.083, -.124, v))
        C = mix(C, rgb(160, 85, 57), .80*band(z-sole-.005, .002))
        belt = abs(v+.087+.106*(z-.109))-.019
        C = mix(C, rgb(42, 19, 18), .95*band(belt, .003)*ss(.048, .077, z))
        return mix(C, rgb(173, 114, 93), .54*ss(.017, .002, abs(v+.089))*ss(.5, .92, N[:, 2]))
    if part in ('tie', 'ribbon'):
        C = mix(C, rgb(87, 0, 18), .45*ss(.21, -.69, N[:, 2]))
        return mix(C, rgb(251, 62, 54), .58*ss(.2, .89, N[:, 2]))
    if part == 'hand':
        return mix(C, rgb(197, 113, 84), .66*ss(.18, -.75, N[:, 2]))
    if part in ('rock', 'plates', 'talon'):
        g = noise(P*29)+.32*noise(P*72)
        m = noise(P*18+5)
        C = mix(C, rgb(71, 50, 43), .32*ss(.48, .85, g)+.68*ss(.11, -.63, N[:, 2]))
        C = mix(C, rgb(218, 187, 158), .21*ss(.56, .29, g)+.51*ss(.12, .74, N[:, 2]))
        C = mix(C, rgb(72, 47, 40), .31*ss(.034, .008, abs(m-.54)))
        return mix(C, rgb(60, 45, 42), .37*ss(.855, .601, z))
    if part == 'amber':
        gleam = np.abs(N[:, 1])*.77-.49*N[:, 0]+.39*N[:, 2]
        C = mix(C, rgb(100, 47, 3), .95*ss(.66, .03, gleam))
        C = mix(C, rgb(255, 215, 100), .82*ss(.66, .97, gleam))
        return mix(C, rgb(255, 250, 203), .88*ss(.89, 1.05, gleam)+.49*ss(1.20, 1.30, z))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        h = np.zeros(len(q))
        if part in ('fringe', 'mane', 'cap', 'pony'):
            h = .0018*noise(q*[57, 53, 14])
        elif part in ('rock', 'plates', 'talon'):
            h = .0055*noise(q*28)+.0017*noise(q*77)
        elif part in ('right', 'left'):
            h = .0035*noise(q*[23, 19, 28])
        rough = {'horn': .34, 'plates': .77, 'talon': .65, 'amber': .28, 'loafersL': .41, 'loafersR': .41,
                 'tie': .56, 'ribbon': .52, 'face': .75, 'pony': .55}.get(part, .71)
        return h, np.ones(len(q)), np.full(len(q), .50), np.full(len(q), rough)
    return f
