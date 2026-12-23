"""ペルセポネ。深海の星雲をまとい、真珠と珊瑚の三叉槍を持つ女王。"""
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

import human as H
from illumine import BONES as BASE, BONE_R as RADII, MOTION, curve, unit, quads, Sweep
from sculpt import Part, rot, smoothstep as ss


NAME = 'persephone_ssr'
CRISP = True
EXTRA = {'glow': .68, 'dim': .34, 'bound': 1.9}
SHADE = (.71, .62, .81)
PI = np.pi

# 織物は3チャンネルを丈、幅、裏地の補間に使う。
PALETTE = {
    'warp': (255, 0, 0), 'weft': (0, 255, 0), 'lining': (0, 0, 255),
    'skin': (187, 164, 178), 'metal': (43, 29, 65), 'silver': (156, 138, 159),
    'pearl': (229, 215, 224), 'coral': (220, 82, 151), 'blue': (79, 147, 200),
    'ice': (166, 203, 235), 'rose': (240, 110, 186), 'ink': (23, 13, 45),
    'shell': (178, 122, 115), 'shine': (255, 245, 255),
}
COL, mix = H.mixer(PALETTE)
TEXEL = {
    'face': 3.54, 'body': 2.06, 'limb': .93, 'palm': 1.06, 'skirt': 1.17,
    'veil': .92, 'cap': 1., 'ribbon': 1., 'petal': 1.5, 'plate': 1.55,
    'crystal': 1.48, 'crown': 1.58, 'pearl': 1.12, 'coral': 1.03,
    'trident': 1.25, 'sphere': 1.68, 'stone': 1.7, 'sea': .73, 'spray': .68,
    'stream': 1.15, 'jelly': 1.12, 'thread': .74,
}
# 共通の二足歩行の関節に合わせる。両手は高さも物を持つ角度も異なる。
BONES = {
    **BASE,
    'hips': (None, (0, .02, .865), (0, .02, .998)),
    'spine': ('hips', (0, .02, .998), (0, .02, 1.145)),
    'chest': ('spine', (0, .02, 1.145), (0, .016, 1.301)),
    'neck': ('chest', (0, .016, 1.301), (0, -.008, 1.388)),
    'head': ('neck', (0, -.008, 1.388), (0, -.013, 1.71)),
    'thighL': ('hips', (.083, .019, .864), (.087, -.023, .49)),
    'shinL': ('thighL', (.087, -.023, .49), (.049, .022, .093)),
    'footL': ('shinL', (.049, .022, .093), (.041, -.056, .019)),
    'clavL': ('chest', (.03, .016, 1.305), (.11, .003, 1.274)),
    'armL': ('clavL', (.11, .003, 1.274), (.211, -.032, 1.10)),
    'foreL': ('armL', (.211, -.032, 1.10), (.449, -.163, 1.019)),
    'handL': ('foreL', (.449, -.163, 1.019), (.526, -.198, .999)),
    'foreR': ('armR', (-.211, -.032, 1.10), (-.419, -.101, 1.113)),
    'handR': ('foreR', (-.419, -.101, 1.113), (-.496, -.108, 1.135)),
    'hair1L': ('head', (.354, .09, 1.303), (.492, .112, .912)),
    'hair2L': ('hair1L', (.492, .112, .912), (.612, .145, .432)),
    'skirtL': ('hips', (.142, .014, .917), (.416, .017, .285)),
    'crest1': ('chest', (.105, .0, 1.276), (.502, -.198, 1.0)),
    'cape1': ('chest', (0, .254, 1.228), (0, .358, .758)),
    'cape2': ('cape1', (0, .358, .758), (0, .419, .32)),
}
BONE_R = {**RADII, 'chest': .103, 'arm': .063, 'fore': .067, 'hand': .067,
          'hips': .133, 'skirt': .145, 'head': .19, 'cape1': .175, 'cape2': .175}


def rgb(*c):
    return np.array(c) / 255.


def grid(n, m):
    return np.linspace(0, 1, n)[:, None], np.linspace(0, 1, m)[None, :]


class Textile(Part):
    """折り返しと裏地まである布。曲げる前の布の座標で縁取りや刺繍を描く。"""
    def __init__(self, name, g, tris, bones, thickness, *, seam=(), only=False):
        super().__init__(name, voxel=.0004, tris=tris, only=only)
        self.bones = bones
        normal = unit(np.cross(*np.gradient(g, axis=(0, 1))))
        for edge in seam:
            normal[:, edge, 0] = 0
            g[:, edge, 0] = 0
        off = normal * (np.asarray(thickness) * .5)[..., None]
        self.verts = np.vstack([(g + off).reshape(-1, 3), (g - off).reshape(-1, 3)])
        u, v = grid(*g.shape[:2])
        uv = np.stack(np.broadcast_arrays(u, v), -1).reshape(-1, 2)
        n = len(uv)
        self.uv = np.vstack([np.c_[uv, np.zeros(n)], np.c_[uv, np.ones(n)]])
        self.tree = cKDTree(self.verts)
        ids = np.arange(n).reshape(g.shape[:2])
        faces = quads(ids)
        edges = [ids[0, ::-1], ids[-1]]
        if 0 not in seam:
            edges.append(ids[:, 0])
        if -1 not in seam:
            edges.append(ids[::-1, -1])
        self.faces = np.vstack([faces, faces[:, ::-1] + n,
                                *(quads(np.stack([e, e + n])) for e in edges)])

    def mesh(self, half=True):
        return self.verts, self.faces

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        if P is self.verts:
            w[:, :3] = self.uv
        else:
            d, i = self.tree.query(P, k=4)
            f = 1 / (d + .00005) ** 2
            w[:, :3] = (self.uv[i] * f[..., None]).sum(1) / f.sum(1, keepdims=True)
        return w


class DressLayer(Part):
    """前後の中心線で左右を縫い合わせ、上端と下端は裏側まで閉じる。"""
    def __init__(self, name, g, tris, bones):
        super().__init__(name, voxel=.0004, tris=tris)
        self.bones = bones
        self.grid = g

    def mesh(self, half=True):
        self.grid[:, [0, -1], 0] = 0
        p = self.grid.reshape(-1, 3)
        ids = np.arange(len(p)).reshape(self.grid.shape[:2])
        faces = [quads(ids)]
        for i, row in enumerate((ids[0], ids[-1, ::-1])):
            faces.append(np.c_[row[:-1], row[1:], np.full(len(row)-1, len(p)+i)])
        caps = (p[ids[[0, -1], 0]] + p[ids[[0, -1], -1]])*.5
        return np.vstack([p, caps]), np.vstack(faces)


def body_parts():
    face = Part('face', voxel=.00433, tris=296, bone='head')
    face.ball((0, -.031, 1.57), (.157, .154, .167), k=.015)
    face.ball((0, -.062, 1.485), (.141, .131, .115), k=.061)
    face.ball((0, -.081, 1.428), (.092, .093, .056), k=.051)

    # 立ち襟から帯の内側まで続く身頃。前身頃を平らに、腰の絞りを浅くする。
    z, w, depth, y = (q[:, None] for q in curve([
        (1.412, .036, .038, -.009), (1.361, .038, .039, .003),
        (1.333, .061, .052, .008), (1.310, .102, .067, .011),
        (1.275, .134, .082, .013), (1.212, .128, .086, .013),
        (1.152, .121, .085, .014), (1.062, .112, .081, .016),
        (.988, .119, .087, .018), (.919, .141, .099, .019),
        (.836, .134, .095, .021)], 118).T)
    a = np.linspace(0, PI, 81)[None, :]
    g = np.stack(np.broadcast_arrays(w*np.sin(a), y-depth*np.cos(a), z), -1)
    yield face
    yield DressLayer('body', g, 232, ['hips', 'spine', 'chest', 'neck', 'clav'])
    for side in (True, 'R'):
        arm = Part('limb', voxel=.0047, tris=176, only=side)
        # 槍側は肩から伸びる飾り骨に沿わせ、手首の大きな返しを槍へ伝えない。
        arm.bones = ['clav', 'crest1'] if side is True else ['clav', 'arm', 'fore', 'hand']
        elbow = [(.081, .008, 1.282, .037), (.119, .001, 1.262, .036),
                 (.16, -.009, 1.18, .031), (.211, -.032, 1.10, .032)]
        if side is True:
            fore = [(.308, -.081, 1.061, .032), (.402, -.147, 1.03, .025),
                    (.462, -.181, 1.012, .021)]
        else:
            fore = [(.292, -.055, 1.098, .031), (.370, -.083, 1.105, .025),
                    (.431, -.103, 1.116, .020)]
        arm.chain(elbow + fore, k=.009)
        yield arm
        hand = Part('palm', voxel=.0028, tris=120, only=side, bone='hand')
        if side is True:
            hand.bone = 'crest1'
            hand.ball((.486, -.186, 1.005), (.046, .032, .038), k=.008)
            for i in range(4):
                h = .977 + i * .016
                a = .487 + .005 * i
                hand.chain([(a, -.201, h, .011), (a + .025, -.219, h - .006, .01),
                            (a + .036, -.199, h + .001, .008)], k=.003)
            hand.cone((.469, -.201, 1.022), (.501, -.22, 1.036), .014, .008, k=.005)
        else:
            hand.ball((.459, -.105, 1.121), (.047, .035, .021), rot(0, -8), k=.01)
            for i, length in enumerate((.06, .074, .068, .05)):
                y = -.137 + .022 * i
                hand.chain([(.475, y, 1.121, .011), (.498, y - .004, 1.135, .010),
                            (.477 + length, y - .009, 1.158 + .006*i, .005)], k=.003)
            hand.cone((.447, -.126, 1.118), (.472, -.157, 1.171), .013, .006, k=.004)
        yield hand


def mantle():
    # 正面の巻き返し、側面の山、後ろの膨らみを断面ごとに決める。
    # 背面の長い中央のひだと、肩の下の短いひだは一枚続き。
    rows = [
        # 高さ、顔側の縁x, y、外側x, y、背中の奥行き
        (1.75, .091, -.149, .205, .028, .184),
        (1.678, .118, -.161, .295, .026, .240),
        (1.580, .131, -.150, .364, .023, .283),
        (1.466, .129, -.143, .414, .045, .324),
        (1.405, .141, -.132, .405, .067, .335),
        (1.333, .246, -.105, .366, .077, .332),
        (1.290, .292, -.075, .395, .080, .329),
        (1.248, .250, -.058, .427, .087, .33),
        (1.199, .341, -.039, .454, .097, .339),
        (1.154, .443, .041, .435, .141, .349),
        (1.1, .350, .115, .380, .186, .371),
        (1.043, .281, .153, .363, .201, .387),
        (.982, .331, .131, .424, .198, .41),
        (.911, .465, .068, .489, .192, .433),
        (.839, .406, .027, .519, .182, .464),
        (.773, .476, .039, .561, .189, .49),
        (.685, .566, .098, .568, .208, .51),
        (.594, .505, .114, .538, .251, .538),
        (.526, .378, .165, .536, .267, .507),
        (.445, .273, .205, .486, .295, .434),
    ]
    u, v = grid(122, 103)
    h, x0, y0, r, y1, back = [a[:, None] for a in curve(rows, len(u)).T]
    # 布の側面で縁を折り戻し、花のようなひさしを作る。
    lip = .022 * np.cos(17*h + .4)
    flare = ss(1.34, 1.1, h)
    panel = .105 + .228*ss(1.696, .413, h)
    xs = np.hstack([x0, .74*x0 + .26*r + lip, .47*x0 + .53*r - lip,
                    .18*x0 + .82*r, r, .91*r, .74*r, .64*r, panel,
                    .82*panel, .51*panel, .279*panel, r*0])
    ys = np.hstack([y0, y0 + .019 - .7*lip, .80*y0 + .20*y1 + .025,
                    .67*y0 + .33*y1 - .013, y1, y1*.47 + back*.53, back - .088,
                    back - .097, back - .023, back - .002, back - .036,
                    back + .004, back + .015])
    a = [0, .067, .149, .228, .331, .458, .585, .655, .724, .782, .894, .954, 1.]
    x = CubicSpline(a, xs, axis=1)(v[0])
    y = CubicSpline(a, ys, axis=1, bc_type=('natural', (1, np.zeros(len(u)))))(v[0])
    y += (.012 + .008*flare) * np.sin(9*h + 7*v) * np.sin(PI*v)
    # 中央はふくらみながら脇よりも長く落ちる。裾の先は丸く、縁は薄く。
    fall = ss(.578, .986, v)
    z = h + (.137*np.sin(v*PI) - .115*fall) * u**4
    z += .015 * np.sin(13*v + h*11)*np.sin(v*PI)*ss(.18, .86, u)
    thick = .021 + .01*np.sin(PI*v)**2
    # 背中で左右の星雲をつなぎ、光の流れを対称に繰り返さない。
    x[:, -1] = 0
    g = np.stack([x, y, z], -1)
    g = np.concatenate([g, g[:, -2::-1]*[-1, 1, 1]], axis=1)
    yield Textile('veil', g, 1660, ['head', 'spine', 'hips'],
                  np.hstack([thick, thick[:, -2::-1]]), only=True)
    cap = Part('cap', tris=116, voxel=.0077, bone='head')
    cap.ball((0, .028, 1.652), (.216, .203, .137), k=.009)
    yield cap


# 蛍光色の房。ひねりを入れ、S字の谷でも幅がつぶれないようにする。
RIBBON = [
    (.32, .102, 1.409, .029, .52), (.409, .123, 1.194, .038, .33),
    (.485, .122, 1.042, .053, -.19), (.527, .098, .994, .062, -.21),
    (.492, .079, .888, .063, .43), (.616, .071, .788, .068, .28),
    (.575, .078, .687, .067, -.2), (.687, .098, .56, .078, -.08),
    (.577, .115, .461, .063, .37), (.620, .099, .412, .051, .19),
    (.657, .045, .34, .043, -.18), (.578, -.002, .291, .026, -.08),
    (.458, -.044, .244, .008, .22),
]


# 光の筋も形と同じなめらかな軌道に沿わせる。
RIBBON_AXIS = curve(RIBBON, 192)
RIBBON_AXIS[:, :2] = gaussian_filter1d(RIBBON_AXIS[:, :2], 3.6, axis=0, mode='nearest')


def ribbon():
    a = np.linspace(0, 2*PI, 20, endpoint=False)[None, :]
    x, y, z, w, bend = (s[:, None] for s in RIBBON_AXIS.T)
    s, t = w * np.cos(a), .49 * w * np.sin(a)
    tilt = .074 * np.arctan2(np.gradient(x, axis=0), -np.gradient(z, axis=0))
    dx = s*np.cos(bend) - t*np.sin(bend)
    g = np.stack([x + dx*np.cos(tilt), y + s*np.sin(bend) + t*np.cos(bend),
                  z + dx*np.sin(tilt)], -1)
    return Sweep('ribbon', g, 592, ['hair1', 'hair2'])


def pleat_phase(a, z):
    # 身頃の下で細く寄せたひだが、水面の近くで少し外側へ流れる。
    return 12*a + np.sin(2*a)*(1.5*np.sin(7*z-.23) - .57) + .41*np.sin(4*a)


def long_skirt():
    # 帯の下から足首まで全周を覆う。裾を水面のすぐ上で内側へ返す。
    z, r = (v[:, None] for v in curve([
        (.991, .093), (.912, .151), (.795, .178), (.656, .207),
        (.490, .240), (.327, .270), (.189, .291), (.108, .304),
        (.069, .311), (.059, .306), (.067, .288), (.099, .235),
        (.123, .134), (.127, .044)], 165).T)
    a = np.linspace(0, PI, 157)[None, :]
    fall = ss(.923, .106, z)
    phase = pleat_phase(a, z)
    fold = np.cos(phase) - .16*np.cos(2*phase)
    # 中ほどは左右へふわりと広がり、前の刺繍布の下へ収まる。
    flare = .042*ss(.87, .42, z)*ss(-.12, .45, z)*np.sin(a)**4
    r = r + ((.006 + .015*fall)*fold + flare)*ss(.09, .21, r)
    z = z + (.007 - .008*np.cos(phase) + .003*np.cos(6*a))*ss(.32, .075, z)*ss(.15, .26, r)
    g = np.stack([r*np.sin(a), .019 + .031*fall - .705*r*np.cos(a), z], -1)
    return DressLayer('skirt', g, 472, ['hips', 'skirt'])


def gown():
    yield long_skirt()
    # 一枚ずつ外へ反る花弁。奥の二枚は背中のベールの下からのぞく。
    u, v = grid(116, 29)
    t = 2*v-1
    for i, path in enumerate((
        [(.118, -.061, .943, .059, .61), (.165, -.120, .79, .06, .54),
         (.230, -.167, .582, .076, .31), (.349, -.202, .406, .095, .20),
         (.378, -.186, .274, .090, .44), (.335, -.138, .158, .005, .75)],
        [(.114, .059, .951, .068, 1.32), (.198, .064, .778, .089, .71),
         (.306, .082, .604, .084, .52), (.432, .077, .469, .097, .41),
         (.467, .087, .358, .081, .42), (.413, .125, .203, .005, .4)]
    )):
        x, y, z, w, a = [q[:, None] for q in curve(path, len(u)).T]
        s = t*w
        d = (.22*t**2 - .14*np.cos(3.6*t + u*2))*w
        f = 1 if i == 0 else -1
        g = np.stack([x + s*np.cos(a) - d*np.sin(a),
                      y + f*(s*np.sin(a) + d*np.cos(a)),
                      z + .04*t*np.sin(PI*u) + .056*t**2*u**3], -1)
        yield Textile('petal', g, 340 if i == 0 else 268, ['hips', 'skirt'], .016)
    # 正面の刺繍布も長いスカートと同じ骨に沿わせ、表に重ねる。
    x, y, z, w = [q[:, None] for q in curve([
        (-.028, -.099, .937, .069), (-.008, -.185, .764, .080),
        (.065, -.219, .557, .079), (.152, -.247, .376, .095),
        (.178, -.233, .266, .081), (.133, -.197, .167, .003)], len(u)).T]
    g = np.stack([x + t*w, y + .032*(t*t - .3) - .012*np.sin(PI*(t+u)),
                  z+.037*t*np.sin(PI*u)+.052*t*t*u**3], -1)
    yield Textile('petal', g, 202, ['hips', 'skirt'], .016, only=True)

    u, v = grid(58, 126)
    a = v*PI
    h = .974 + .044 * np.sin(a) - .021*np.cos(4*a)
    edge = .853 - .094 * np.cos(6*a) - .043 * np.cos(2*a)
    r = .13 + .095*u + .024*np.cos(6*a)*u
    g = np.stack([r*np.sin(a), .014 - (.121 + .075*u)*np.cos(a),
                  h*(1-u) + edge*u], -1)
    yield Textile('plate', g, 196, ['hips', 'spine'], .019, seam=(0, -1))


def tube(name, path, tris, bone, only=False, flat=1., axis=(0, 1, 0)):
    """細い金具、糸、水の帯。軸に直交する断面を曲線に沿わせる。"""
    s = curve(path, 12*(len(path)-1) + 1)
    p = s[:, :3]
    d = unit(np.gradient(p, axis=0))
    w = unit(np.cross(d, axis))
    n = np.cross(w, d)
    a = np.linspace(0, 2*PI, 18, endpoint=False)[None, :, None]
    g = p[:, None] + np.maximum(.0006, s[:, None, 3:]) * (
        w[:, None]*np.cos(a) + n[:, None]*np.sin(a)*flat)
    return Sweep(name, g, tris, [bone], only=only)


def crown():
    # 大粒の水晶を葉の形に削る。
    p = Part('crystal', voxel=.00374, tris=240)
    p.bones = ['ear1', 'ear2']
    p.chain([(.109, -.049, 1.735, .042), (.133, -.050, 1.824, .069),
             (.156, -.043, 1.906, .052), (.187, -.032, 1.986, .021),
             (.207, -.022, 2.031, .002)], n=8, k=.009, mirror=True)
    yield p

    # 眉間へ下がる尖頭の台座と、中央の真珠を囲む左右の輪。
    m = Part('crown', tris=356, voxel=.0036, bone='head', soft=.0016)
    m.chain([(0, -.211, 1.654, .015), (.059, -.205, 1.692, .025),
             (.157, -.155, 1.707, .024), (.23, -.088, 1.696, .021),
             (.258, .008, 1.691, .024), (.219, .112, 1.706, .022),
             (.102, .155, 1.729, .012)], k=.006, mat='metal', mirror=True)
    m.ball((0, -.215, 1.726), (.062, .029, .071), k=.007, mat='metal')
    m.ball((0, -.244, 1.731), (.029, .019, .03), k=.005, mat='pearl')
    m.cone((0, -.214, 1.743), (0, -.214, 1.931), .016, .006, k=.004, mat='metal')
    m.cone((0, -.214, 1.873), (0, -.214, 1.911), .007, .024, k=.004, mat='ice')
    m.cone((0, -.214, 1.911), (0, -.214, 1.959), .024, .001, k=.003, mat='ice')
    m.chain([(0, -.216, 1.854, .009), (.051, -.212, 1.831, .01),
             (.055, -.216, 1.787, .009), (.035, -.218, 1.769, .011)],
            k=.003, mat='metal', mirror=True)
    for x, y, h in [(.087, -.197, 1.843), (.156, -.150, 1.798), (.236, -.087, 1.769)]:
        m.chain([(x-.039, y-.014, 1.701, .014), (x, y, 1.745, .023),
                 (x+.019, y, h, .001)], k=.004, mat='metal', mirror=True)
        m.ball((x, y-.025, 1.699), .014 if x < .1 else .021, k=.003,
               mat='pearl', mirror=True)
    yield m
    c = Part('coral', tris=254, voxel=.0036, bone='head', soft=.002)
    for path, mat in [
        ([(.184, 1.699), (.252, 1.77), (.316, 1.811), (.335, 1.875)], 'coral'),
        ([(.294, 1.798), (.279, 1.845), (.294, 1.892)], 'coral'),
        ([(.315, 1.812), (.342, 1.815), (.364, 1.836)], 'coral'),
        ([(.26, 1.768), (.324, 1.771), (.362, 1.796)], 'coral'),
        ([(.193, 1.72), (.250, 1.76), (.265, 1.834)], 'blue'),
        ([(.219, 1.722), (.277, 1.751), (.319, 1.73)], 'blue'),
        ([(.229, 1.742), (.221, 1.778), (.24, 1.802)], 'blue'),
    ]:
        c.chain([(x, -.039 + .23*(x-.18) - .038*(mat == 'blue'), z, w)
                 for (x, z), w in zip(path, np.linspace(.016, .006, len(path)))],
                k=.005, mat=mat, mirror=True)
    yield c
    for path, budget in (
        ([(0, -.207, 1.617), (.048, -.202, 1.634), (.098, -.185, 1.666),
          (.132, -.174, 1.694)], 78),
        ([(.153, -.180, 1.692), (.224, -.145, 1.633), (.299, -.146, 1.606),
          (.342, -.101, 1.625), (.353, .008, 1.628), (.35, .132, 1.619),
          (.29, .21, 1.608), (.203, .236, 1.635), (.116, .25, 1.694)], 248),
        ([(.263, .202, 1.525), (.214, .255, 1.546), (.163, .265, 1.598),
          (.118, .269, 1.679)], 94),
    ):
        yield pearls(path, budget)


def pearls(path, tris):
    """真珠の連なりを弧長で等分し、一粒ごとに断面を膨らませる。"""
    track = curve(path, 300)
    length = np.r_[0, np.cumsum(np.linalg.norm(np.diff(track, axis=0), axis=1))]
    count = round(length[-1]/.028)
    u = np.linspace(0., count, 9*count + 1)
    p = CubicSpline(length, track)(u*length[-1]/count)
    d = unit(np.gradient(p, axis=0))
    w = unit(np.cross(d, [0., 0., 1.]))
    n = np.cross(w, d)
    a = np.linspace(0., 2*PI, 12, endpoint=False)[None, :, None]
    r = .0065 + .0067 * np.sin(PI*u)**2
    g = p[:, None] + r[:, None, None]*(w[:, None]*np.cos(a) + n[:, None]*np.sin(a))
    return Sweep('pearl', g, tris, ['head'])


GRIP = np.array([.502, -.198, 1.])
# 柄を掌に固定する。手を構えたときに穂先が外を向き、石突きは裾の前へ。
STAFF = rot(-6, 18.5, 0)
SPHERE = np.array([.532, -.126, 1.294])


def staff(x, z, y=0.):
    return GRIP + STAFF @ [x, y, z]


def equipment():
    p = Part('trident', tris=626, voxel=.0057, only=True, bone='crest1', soft=.002)
    def line(path, mat='metal', depth=0):
        p.chain([(*staff(x, z, depth), r) for x, z, r in path], n=4, k=.003, mat=mat)
    line([(0, -.984, .002), (0, -.813, .023), (0, -.718, .012),
          (0, .0, .014), (0, .286, .012), (0, .355, .034), (0, .409, .048)])
    for h, w in [(-.806, .018), (.391, .025)]:
        for f in (-1, 1):
            p.ball(staff(0, h, f*(w+.012)), w, k=.003, mat='pearl')
    for f in (-1, 1):
        line([(0, .386, .03), (.036*f, .441, .022), (.119*f, .48, .015),
              (.143*f, .575, .013), (.120*f, .715, .011), (.128*f, .856, .001)])
        line([(.119*f, .736, .015), (.138*f, .708, .01), (.162*f, .683, .001)])
        line([(.10*f, .463, .013), (.166*f, .50, .012), (.193*f, .58, .006)], 'coral')
        line([(.161*f, .49, .009), (.205*f, .513, .008), (.229*f, .555, .005)], 'coral')
        line([(.10*f, .454, .012), (.145*f, .445, .011), (.187*f, .466, .004)], 'blue')
        line([(0, -.786, .012), (.034*f, -.733, .011), (.044*f, -.676, .004)], 'coral')
        line([(.008*f, .267, .009), (.084*f, .318, .009),
              (.096*f, .406, .008), (.111*f, .471, .006)], 'pearl', -.018)
    line([(0, .603, .015), (0, .752, .011), (0, .795, .031), (0, .932, .001)])
    for z in [-.78, -.712, .247, .308, .651]:
        p.ball(staff(0, z), .022, k=.004, mat='metal')
    yield p
    for name, center, r, side, budget in (
            ('stone', staff(0, .556), .077, True, 132),
            ('sphere', SPHERE, .116, 'R', 204)):
        orb = Part(name, voxel=.00543, tris=budget, only=side, bone='crest1' if side is True else 'hand')
        orb.ball(center, r)
        yield orb


def jellyfish():
    # 一つずつ傘を傾け、糸を細い独立した房として末端まで残す。
    for x, y, z, s, side in [(.753, .07, .935, .88, True), (.308, .092, 1.908, .43, True),
                             (.704, .082, 1.092, .95, 'R'), (.452, .041, 1.657, .76, 'R')]:
        j = Part('jelly', voxel=.0035, tris=46 if s > .6 else 24, bone='crest1', only=side)
        j.ball((x, y, z), np.array([.054, .049, .036])*s, rot(0, 18), k=.002)
        j.ball((x-.009*s, y, z-.03*s), np.array([.053, .043, .026])*s,
               rot(0, 18), k=.002, cut=True)
        yield j
        for i in range(3 if s > .6 else 2):
            d = (i-1)*.022*s
            wave = [(x+d, y, z-.006*s-d*.26, .005),
                    (x+d-.018*s, y-.003, z-.041*s, .0048),
                    (x+d-.017*s, y+.012, z-(.076+i*.006)*s, .0036),
                    (x+d-.05*s, y, z-(.123+i*.012)*s, .001)]
            yield tube('thread', wave, 18 if s > .6 else 12, 'crest1', only=side)


class Wave(Part):
    """渦の内側、波頭、外側、底へと巡る断面を半周掃引する。"""
    def __init__(self):
        super().__init__('sea', voxel=.0005, tris=816, bone='hips')

    def mesh(self, half=True):
        # 半径、前後の波高、両脇の波高。返る部分は上を向き、足元には広い窪みを残す。
        profile = [
            (.011, .027, .027), (.21, .043, .053), (.43, .050, .113),
            (.598, .058, .161), (.733, .071, .267), (.827, .083, .442),
            (.795, .091, .598), (.751, .094, .633), (.833, .102, .612),
            (.944, .096, .513), (.981, .083, .378), (.965, .048, .256),
            (.877, .016, .166), (.752, .002, .092), (.482, -.001, .03),
            (.208, -.002, .003), (.011, -.001, .001)]
        u, v = grid(112, 129)
        a = PI*v
        r, low, high = [s[:, None] for s in curve(profile, len(u)).T]
        # 正面の波は低く、両側は内へ巻く。背後のうねりは裾の奥まで続く。
        side = np.sin(a)**3.38
        height = side * (1.+.057*np.sin(8*a + 1.) + .036*np.cos(12*a-.8))
        height += .026*ss(1.6, 2.4, a)*np.sin(a)**1.1
        h = low + (high-low)*height*.936
        theta = a + np.sin(a)*(.069*np.sin(2*PI*u) - .079)
        r = r * (1.02+.019*np.sin(9*a+7*u)+.021*np.sin(4*a-12*u))
        x = r*np.sin(theta)
        x[:, [0, -1]] = 0
        g = np.stack([x, .026-.87*r*np.cos(theta), h], -1)
        # 中心の小さな輪ほど分割を減らし、針状の三角形が一点へ集中するのを防ぐ。
        verts, faces, offset = [], [], 0
        for i, row in enumerate(g):
            step = min(32, 2 ** int(np.floor(-np.log2(min(1., r[i].mean())))))
            ring = row[::step]
            ids = np.arange(len(ring)) + offset
            if i:
                a, b = prev, ids
                if len(a) > len(b):
                    faces.append(np.c_[a[:-1:2], b[:-1], a[1::2]])
                    faces.append(np.c_[a[1::2], b[:-1], b[1:]])
                    faces.append(np.c_[a[1::2], b[1:], a[2::2]])
                elif len(a) < len(b):
                    faces.append(np.c_[a[:-1], b[:-1:2], b[1::2]])
                    faces.append(np.c_[a[:-1], b[1::2], a[1:]])
                    faces.append(np.c_[a[1:], b[1::2], b[2::2]])
                else:
                    faces.append(quads(np.vstack([a, b])))
            else:
                first = ids
            verts.append(ring)
            offset += len(ring)
            prev = ids
        faces.append(quads(np.vstack([ids, first])))
        return np.vstack(verts), np.vstack(faces)


def tide():
    yield Wave()
    # 波頭が本体の一歩外に飛び出し、先端だけが細いしぶきに分かれる。
    for f in (1, -1):
        path = [(.47, .558*f, .123, .012), (.8, .445*f, .189, .029),
                (.953, .313*f, .317, .03), (.984, .183*f, .491, .026),
                (.902, .09*f, .626, .016), (.826, .027*f, .633, .002)]
        yield tube('spray', path, 72, 'hips', flat=.68)
    p = Part('spray', tris=112, voxel=.0063, bone='hips')
    for x, y, z, r in [(.992, .126, .54, .014), (.944, -.06, .665, .021),
                       (.838, -.081, .706, .012), (1.018, -.067, .429, .01),
                       (.71, .39, .344, .019)]:
        p.ball((x, y, z), (r, r*.77, r*1.38), rot(0, -28), mirror=True)
    yield p
    yield tube('stream', [(-.542, -.127, .62, .003), (-.469, -.199, .731, .023),
                          (-.305, -.255, .831, .018), (-.085, -.267, .886, .027),
                          (.126, -.231, .923, .037), (.224, -.123, .991, .033),
                          (.206, -.066, 1.065, .018), (.119, -.091, 1.074, .002)],
               130, 'spine', only=True, flat=.5)
    yield tube('stream', [(-.291, -.254, .833, .002), (-.175, -.255, .927, .012),
                          (-.06, -.251, .928, .002)], 34, 'spine', only=True)


def parts():
    return [*body_parts(), *mantle(), ribbon(), *gown(), *crown(), *equipment(),
            *jellyfish(), *tide()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


# 表面の模様 --------------------------------------------------------------
def light_eye(c, x, z, cx, cz, w, h, lean, mask, main=False):
    """両端が尖る杏形。内側に白い光を寄せ、上縁を濃くする。"""
    u = (x - cx) / w
    v = (z - cz - lean*(x - cx)) / h
    if main:
        u = ((x-cx)*.756 + (z-cz)*.655)/w
        v = ((z-cz)*.756 - (x-cx)*.655)/h
    boundary = np.abs(v)**1.52 + np.abs(u)**1.56
    r = boundary**.65
    c = mix(c, rgb(162, 55, 136), .54*mask*ss(1.85, 1., r))
    c = mix(c, rgb(39, 12, 49), mask*ss(1.29 + v*.07, 1.13 + v*.07, r))
    glow = np.hypot((u+.13)*1.09, (v-.19)*.89)
    iris = mix(rgb(177, 10, 126), rgb(250, 43, 182), ss(1.14, .59, glow))
    iris = mix(iris, rgb(255, 172, 231), ss(.85, .23, glow))
    iris = mix(iris, COL['shine'], ss(.45, .03, glow))
    if main:
        # 下縁に細い返りの光。
        iris = mix(iris, rgb(252, 141, 233), .72*ss(-.17, -.57, v)*ss(.77, .93, r))
    return mix(c, iris, mask*ss(1.055, .935, r))


def face_paint(P, N):
    x, y, z = P.T
    front = ss(-.039, -.093, y)
    c = mix(rgb(103, 74, 103), rgb(206, 186, 185), ss(.09, .94, -N[:, 1]))
    c = mix(c, rgb(233, 208, 202), .6*front*ss(.118, .006, x)*ss(1.38, 1.523, z))
    c = mix(c, rgb(86, 58, 83), .63*ss(1.56, 1.679, z))
    c = mix(c, rgb(226, 90, 169), .78*ss(1., .18, np.hypot((x-.113)/.055, (z-1.437)/.039)))
    for a, b in ((.096, 1.437), (.113, 1.425), (.123, 1.444)):
        c = mix(c, rgb(165, 46, 133), .85*ss(.005, .002, np.hypot(x-a, z-b)))
    c = light_eye(c, x, z, .078, 1.488, .054, .034, .52, front, True)
    c = light_eye(c, x, z, .059, 1.569, .026, .017, .48, front)
    r = x/.018 + np.abs((z-1.551)/np.where(z>1.551, .032, .056))
    c = mix(c, rgb(117, 41, 116), front*ss(1.31, .98, r))
    c = mix(c, rgb(248, 53, 169), front*ss(1., .64, r))
    return mix(c, COL['shine'], front*ss(1., .37, np.hypot(x/.012, (z-1.554)/.017)))


def piping(c, d, width, metal=True):
    a = d / width
    c = mix(c, rgb(31, 14, 42), ss(1.85, 1.12, np.abs(a)))
    color = mix(rgb(102, 56, 69), rgb(198, 146, 116), ss(-1., .6, a))
    if not metal:
        color = mix(rgb(71, 52, 84), rgb(220, 194, 201), ss(-1., .6, a))
    return mix(c, color, ss(1.18, .76, np.abs(a)))


def bodice(P, N):
    x, y, z = P.T
    a = np.arctan2(x, .015-y)
    # 立ち襟から腰まで紫の絹。金糸を胸元の宝石から帯へつなぐ。
    sheen = .47 + .31*np.cos(2*a) + .15*np.cos(8*a + .62*np.sin(17*z))
    c = mix(rgb(44, 21, 69), rgb(123, 52, 136), sheen)
    c = mix(c, rgb(71, 48, 119), .47*ss(1.168, 1.317, z))
    c = mix(c, rgb(170, 78, 150), .28*ss(.98, .21, a)*ss(1.16, 1.01, z))
    c = piping(c, z-1.319+.018*np.cos(a), .0055)
    neckline = 1.153 + .108*np.sin(np.minimum(a*1.03, PI/2))
    c = piping(c, neckline-z, .0058)
    c = piping(c, neckline-z-.019, .0027)
    seam = .14 + .59*ss(1.17, .942, z)
    stitch = piping(c, (a-seam)*.096, .0045)
    c = mix(c, stitch, ss(1.148, 1.123, z))
    for h, w in [(1.267, .021), (1.225, .024)]:
        c = light_eye(c, x, z, .049, h, w, .012, .43, ss(-.008, -.038, y))
    jewel = x/.029 + np.abs(z-1.150)/.043
    mount = piping(c, jewel-1.09, .17)
    mount = mix(mount, rgb(213, 43, 155), ss(.87, .68, jewel))
    mount = mix(mount, rgb(255, 211, 252), ss(.65, .1, jewel))
    return mix(c, mount, ss(-.014, -.044, y))


def skirt_silk(P, N, noise):
    x, y, z = P.T
    a = np.arctan2(x, (.019+.031*ss(.923, .106, z)-y)/.705)
    phase = pleat_phase(a, z)
    ridge = .5 + .5*np.cos(phase)
    drift = noise(P*[8, 7, 5]) - .5
    light = .46*ridge + .17*np.cos(phase-.68) + .26 - .083*np.cos(2*phase) + .23*drift
    c = mix(rgb(30, 16, 56), rgb(99, 47, 123), light)
    c = mix(c, rgb(163, 78, 162), .44*ss(.61, 1., ridge)*ss(.83, .32, z))
    # 水面の青い照り返し。ひだをまたぐ光の帯は、折り山で角度が変わる。
    wave = z + .037*np.sin(phase+.4) + .035*np.cos(5*a-10*z) + .083*drift
    c = mix(c, rgb(58, 119, 184), (.33+.43*ridge)*ss(.428, .066, wave))
    c = mix(c, rgb(132, 202, 237), (.23+.33*ridge)*ss(.222, .065, wave))
    c = mix(c, rgb(165, 216, 241), (.10+.18*ridge)*ss(.064, .009, np.abs(wave-.18)))
    # 花弁の金糸に合わせて裾も二重に縁取る。
    rim = z - .089 + .008*np.cos(phase) - .003*np.cos(6*a)
    c = mix(c, rgb(46, 23, 68), .93*ss(.022, .012, np.abs(rim)))
    c = mix(c, rgb(205, 151, 127), (.65+.33*ridge)*ss(.012, .005, np.abs(rim)))
    arch = rim-.019-.041*ridge**2
    c = mix(c, rgb(55, 34, 78), .81*ss(.016, .004, np.abs(arch)))
    c = mix(c, rgb(227, 182, 156), .89*ss(.009, .002, np.abs(arch)))
    return mix(c, rgb(31, 18, 59), ss(-.26, -.84, N[:, 2]))


def stars(c, P, noise, strength=1.):
    tiny = noise(P*94)
    bright = noise(P*49+3)
    c = mix(c, rgb(183, 197, 249), strength*.53*ss(.84, .965, tiny))
    return mix(c, rgb(250, 225, 255), strength*.8*ss(.86, .961, bright))


def night_silk(P, N, uv, noise):
    """紫紺の地に、雲の幅が変わる青緑と薔薇色の星雲。折り山に沿って反射させる。"""
    u, v, inside = uv.T
    x, y, z = P.T
    v = 1 - np.abs(2*v-1)
    t = .5 + .5*np.cos(33*v+1.36*np.sin(z*4.4+v*6))
    c = mix(rgb(19, 11, 43), rgb(59, 41, 99), .24+.55*t+.19*N[:, 2])
    drift = noise(P*4.5 + 4) - .5
    mist = noise(P*[12, 13, 9] + 17) - .5
    dust = noise(P*36) - .5
    q = P + (drift*.21 + mist*.073 + dust*.019)[:, None] * [.89, .57, 1.]
    a = noise(q*[5, 5, 4]+2)
    b = noise(q*[5, 5, 4]+9)
    rose = ss(.40, .89, a + .16*mist)
    ice = ss(.4, .85, b + .20*mist)
    c = mix(c, rgb(112, 39, 117), .55*rose)
    c = mix(c, rgb(34, 98, 148), .66*ice)
    # 対角に伸びる発光の芯。周囲に淡い暈を重ねる。
    d = np.sin(12*x+5*y-9*z+1.7*drift+2.8*mist+.28*dust)
    e = np.cos(8*x+11*y+10*z+2.2*drift+1.4*mist+.3*dust)
    c = mix(c, rgb(233, 67, 167), .46*rose*ss(.72, .0, np.abs(d)))
    c = mix(c, rgb(113, 231, 255), .54*ice*ss(.68, .0, np.abs(e)))
    c = mix(c, rgb(237, 159, 231), rose*ss(.22, 0., np.abs(d))*.39)
    # 裾を横切る星雲。細く白い芯から青緑、藍へ広がる。
    line = z-.664 + x*.79 + .053*np.sin(18*x) + .081*mist + .053*dust
    light = ss(.45, .19, np.abs(x)) * ss(.19, .36, y)
    c = mix(c, rgb(51, 149, 184), .56*light*ss(.142, .008, np.abs(line)))
    c = mix(c, rgb(155, 239, 253), .64*light*ss(.047, .0, np.abs(line)))
    line = z-.828 - .35*x + .095*np.cos(x*13) + .112*mist + .029*dust
    c = mix(c, rgb(166, 42, 139), .47*ss(.117, .004, np.abs(line)))
    c = mix(c, rgb(248, 147, 224), .32*ss(.041, .0, np.abs(line)))
    # 背面中央の布越しの反射光と細い折り目。透過は使わない。
    rear = ss(.46, .74, v)
    bounce = ss(.171, .053, np.abs(x)) * ss(.65, 1.006, z) * ss(1.54, 1.301, z)
    c = mix(c, rgb(138, 110, 129), .78 * rear*bounce)
    folds = .5+.5*np.cos(PI*26*(v-1)+.46*np.sin(z*7+v*5))
    c = mix(c, rgb(103, 93, 163), .23*rear*folds)
    c = mix(c, rgb(19, 12, 49), .18*rear*ss(.28, .02, folds))
    c = mix(c, rgb(168, 168, 226), .105*ss(.87, 1., folds)*rear)
    c = mix(c, rgb(144, 164, 233), .35*ss(.018, .001, np.abs(v-.73))*rear)
    c = mix(c, rgb(37, 24, 76), .23*inside)
    c = mix(c, rgb(54, 124, 172), .3*inside*ss(1.4, .69, z))
    c = mix(c, rgb(109, 110, 161), .33*rear*ss(.046, .02, np.abs(v-.724)))
    # 巻き返しと縁にごく細い玉虫色の線を回す。
    rim = np.minimum(v, 1-u)
    c = mix(c, rgb(106, 97, 181), .48*ss(.06, .0, rim))
    c = mix(c, rgb(227, 151, 215), .72*ss(.01, .001, rim))
    c = mix(c, rgb(117, 199, 232), .4*ss(.012, .0, np.abs(v-.142)))
    c = c*(1+.23*dust[:, None])
    # 雲の中に明るい星の集まる箇所を置く。
    for x0, z0, color in ((.355, 1.449, rgb(244, 125, 223)), (-.311, 1.165, rgb(80, 216, 234)),
                          (.208, .682, rgb(75, 208, 238)), (-.266, .749, rgb(233, 113, 197))):
        r = np.hypot(x-x0, z-z0)
        c = mix(c, color, .68*ss(.106, 0., r))
        c = mix(c, COL['shine'], .86*ss(.025, .006, r))
    return stars(c, P, noise)


def gilded(P, uv, plate):
    u, v, inside = uv.T
    if plate:
        q = np.abs((v*3. + .5) % 1 - .5)*2
        c = mix(rgb(48, 34, 59), rgb(165, 140, 151), .16+.43*q+.25*np.cos(q*10+u*5))
        for val in [u-.12, u-.24, u-.934, u+.35*q-.783]:
            c = piping(c, val, .033, False)
        g = np.hypot(q-.504, (u-.431)*1.18)
        c = piping(c, .085-g, .038)
        return mix(c, COL['pearl'], ss(.065, .016, g))
    wave = .5+.5*np.cos(2*PI*(v+.043*np.sin(u*5.4))-.91)
    c = mix(rgb(46, 23, 63), rgb(113, 48, 109), .23+.65*wave-.29*np.cos(6*u))
    c = mix(c, rgb(181, 83, 154), .52*ss(.71, 1., wave)*ss(.06, .87, u))
    c = mix(c, rgb(21, 15, 53), .48*inside)
    edge = np.minimum(v, 1-v)
    c = piping(c, edge-.046, .023)
    c = piping(c, edge-.096, .0085)
    # 双葉の唐草。両側から渦が中心の菱形を囲む。
    t = 1.-edge*2
    f = t/.54 + np.abs((u-.761)/.207)
    c = piping(c, f-1, .068)
    c = piping(c, f-.79, .038)
    for cx, cy, k, sign in [(.426, .766, .30, 1), (.462, .632, .229, -1)]:
        dx, dy = (t-cx)/k, (u-cy)*6.6/k
        r = np.hypot(dx, dy)
        a = (np.arctan2(sign*dy, dx)+.43) % (2*PI)
        d = np.minimum(np.abs(r - .126 - .19*a), np.abs(r - 1.32 - .19*a))
        c = piping(c, np.maximum(d*k, (r-1.48)*k), .042)
    return c


def magic(P, center, radius, noise, spiral):
    x, y, z = ((P-center) / radius).T
    r = np.hypot(x, z)
    a = np.arctan2(z, x)
    g = noise(P*29)
    if spiral:
        p = 2*a + r*9.2 + .48*g
        c = mix(rgb(28, 28, 77), rgb(99, 182, 224), .5+.5*np.cos(p))
        c = mix(c, rgb(233, 116, 204), .84*ss(.84, .24, r)*(.56+.44*np.sin(p)))
        c = mix(c, rgb(178, 248, 254), .69*ss(.68, .99, np.cos(p*2+r*4)))
        c = mix(c, COL['shine'], ss(.40, .06, r))
    else:
        c = mix(rgb(50, 42, 93), rgb(198, 72, 161), ss(-.3, .71, z))
        c = mix(c, rgb(59, 205, 236), ss(.26, -.52, z+g*.26))
        c = mix(c, rgb(219, 254, 255), ss(.42, 0., np.hypot(x-.13, z+.59)))
    c = mix(c, rgb(201, 244, 255), ss(.965, 1.013, r))
    c = mix(c, COL['shine'], ss(.28, .12, np.hypot(x+.32, z-.45)))
    return stars(c, P*.83, noise)


def water_paint(P, N, noise, sea):
    x, y, z = P.T
    a = np.arctan2(x, .024-y)
    r = np.hypot(x, (y-.024)/.875)
    # 水面の中心では渦を巻き、外周で立ち上がる水に沿って線の向きを変える。
    fold = ss(.08, .47, z)
    m = noise(P*8)-.5
    swirl = r*26 - a*3 + 1.25*m + .43*np.sin(6*a+7*r)
    # 反り返った外周に沿って細かい水筋を重ねる。
    arch = np.hypot(np.abs(x)-.556, (z-.403)*.855)
    brush = 28*arch + .67*np.sin(11*z+3*a) + 2.2*m + 3.83*a
    q = .5 + .5*((1-fold)*np.sin(swirl) + fold*np.sin(brush))
    c = mix(rgb(19, 17, 49), rgb(62, 117, 157), .21+.79*q)
    c = mix(c, rgb(112, 65, 128), .58*ss(.54, .87, noise(P*5+5)))
    c = mix(c, rgb(101, 196, 227), .39*ss(.66, .995, q))
    fine = (1-fold)*np.cos(2.4*swirl+r*7) + fold*np.sin(2.72*brush)
    c = mix(c, rgb(180, 226, 246), .57*ss(.86, .997, fine))
    if sea:
        trace = np.sin(61*arch - 6*a + 13*z + 2.4*m)
        c = mix(c, rgb(131, 216, 240), .46*ss(.83, .99, trace)*fold)
        c = mix(c, rgb(88, 189, 219), .65*ss(.56, .107, r))
        c = mix(c, rgb(165, 238, 255), .82*ss(.36, .059, r))
        c = mix(c, rgb(251, 132, 214), .86*ss(.172, .015, r))
        c = mix(c, rgb(148, 204, 242), .24*ss(.36, .64, z))
    else:
        c = mix(c, rgb(123, 186, 220), .32+.24*N[:, 2])
        c = mix(c, rgb(193, 240, 247), .44*ss(.31, .77, N[:, 2]))
    return mix(c, COL['shine'], ss(.888, .98, noise(P*50)))


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'face':
        return face_paint(P, N)
    if part == 'body':
        return bodice(P, N)
    if part in ('limb', 'palm'):
        c = mix(rgb(107, 77, 111), rgb(201, 175, 183), .64+.4*nz-.14*ny)
        c = mix(c, rgb(234, 210, 206), .42*ss(.65, 1., nz-ny*.47))
        # 手首までの銀藤の袖。細い同系色の折り返し。
        if part == 'limb':
            cuff = x-.352+.013*ny
            c = mix(c, rgb(165, 143, 176), .38*ss(-.006, .008, cuff))
            c = mix(c, rgb(213, 191, 207), .7*ss(.007, .002, np.abs(cuff)))
        return c
    if part == 'skirt':
        return skirt_silk(P, N, noise)
    if part == 'veil':
        return night_silk(P, N, C, noise)
    if part == 'cap':
        c = mix(rgb(26, 12, 53), rgb(70, 58, 120), .48+.29*nz+.22*np.cos(x*92))
        return stars(c, P, noise)
    if part in ('petal', 'plate'):
        return gilded(P, C, part == 'plate')
    if part == 'ribbon':
        axis = RIBBON_AXIS[::-1]
        u = ((x - np.interp(z, axis[:, 2], axis[:, 0])) /
             np.maximum(.023, np.interp(z, axis[:, 2], axis[:, 3])))
        c = mix(rgb(158, 39, 115), rgb(249, 118, 192), .55+.29*np.cos(6*u+.45*np.sin(z*18))+.19*nz)
        c = mix(c, rgb(252, 169, 218), .49*ss(.61, .25, z))
        c = mix(c, rgb(255, 209, 234), .79*ss(.23, .025, np.abs(u-.63)))
        c = mix(c, rgb(255, 179, 223), .63*ss(.18, .024, np.abs(u+.21)))
        return mix(c, rgb(239, 184, 239), .51*ss(.76, 1., np.abs(u)))
    if part == 'crystal':
        u = x-.134-.34*(z-1.824)
        t = .5+.5*np.cos(106*u+z*10)
        c = mix(rgb(142, 60, 133), rgb(243, 128, 206), .65*t+.33*nz)
        c = mix(c, rgb(106, 158, 200), ss(1.777, 1.963, z-.04*np.sin(x*75)))
        c = mix(c, rgb(232, 222, 250), .38*ss(.28, .97, t)+.54*ss(1.883, 2., z))
        c = mix(c, COL['shine'], .77*ss(.009, .001, np.abs(u+.022-.014*np.sin(z*29))))
        return stars(c, P, noise, .67)
    if part == 'pearl':
        # 粒の底は紫の反射、山には一点の白い光。
        a = .44*nz + .26*np.abs(ny) - .24*nx
        c = mix(rgb(61, 40, 79), rgb(239, 217, 226), .39+.93*a)
        return mix(c, COL['shine'], ss(.38, .57, a))
    if part in ('coral', 'trident', 'crown'):
        metal = C[:, 0] < .255
        c = mix(C*.59, C*1.05, ss(-.68, .54, nz-.28*nx))
        c = mix(c, rgb(157, 127, 171), .51*ss(.2, .97, nz)*metal)
        c = mix(c, rgb(237, 218, 229), .61*ss(.82, .99, np.abs(.84*nx+.53*ny))*metal)
        if part == 'trident':
            u, _, h = ((P-GRIP) @ STAFF).T
            edge = (N @ STAFF)[:, 0]
            cut = ss(.66, .78, h) + ss(-.84, -.9, h)
            c = mix(c, rgb(141, 68, 128), .66*cut)
            c = mix(c, rgb(250, 215, 227), cut*ss(.2, -.58, edge))
            c = mix(c, rgb(133, 173, 225), .66*ss(.41, .53, h)*ss(.39, .78, edge))
            bead = .5 + .5*np.cos(h*211 - np.abs(u)*175)
            c = mix(c, rgb(49, 28, 60), .9*ss(.59, .03, bead)*(C[:, 1]>.81))
        return mix(c, rgb(255, 241, 253), .52*ss(.74, .95, nz)*~metal)
    if part == 'sphere':
        return magic(P, SPHERE, .116, noise, True)
    if part == 'stone':
        return magic(P, staff(0, .556), .077, noise, False)
    if part == 'thread':
        return mix(rgb(102, 119, 167), rgb(182, 206, 237), .66+.24*nz)
    if part == 'jelly':
        c = mix(rgb(119, 99, 156), rgb(146, 187, 226), .51+.43*nz)
        return mix(c, rgb(255, 193, 223), .61*ss(.8, .98, np.abs(ny)))
    if part == 'stream':
        c = mix(rgb(52, 67, 131), rgb(81, 164, 191), .65+.29*nz)
        c = mix(c, rgb(199, 235, 249), .82*ss(.48, .78, nz))
        return mix(c, rgb(217, 204, 242), .67*ss(-.6, -.93, nz))
    if part in ('sea', 'spray'):
        return water_paint(P, N, noise, part == 'sea')
    return C


def detail(part, HP, HN, Scales, noise):
    def surface(P):
        q = np.zeros(len(P))
        rough = {'face': .68, 'crown': .45, 'crystal': .49, 'pearl': .42,
                 'stone': .32, 'sphere': .41, 'trident': .49, 'sea': .54,
                 'spray': .52, 'stream': .47, 'plate': .51}.get(part, .82)
        return q, q+1, q+.5, q+rough
    return surface
