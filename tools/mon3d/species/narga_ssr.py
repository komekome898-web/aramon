"""重装機ナガバスター。左右で異なる砲と、白い外殻を背負った機械のナーガ。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

from narga_v1 import MOTION, BONES as BASE, BONE_R as RADII
from sculpt import Part, rot, smoothstep as ss, spline

NAME = 'narga_ssr'
CRISP = True
EXTRA = {'glow': .53, 'dim': .71, 'bound': 1.95}
SHADE = (.60, .61, .75)
PALETTE = {
    'skin': (231, 243, 255), 'ice': (158, 176, 220), 'shadow': (87, 96, 136),
    'mask': (159, 179, 204), 'ink': (29, 19, 38), 'joint': (88, 67, 39),
    'green': (96, 218, 5), 'leaf': (49, 128, 5), 'lime': (164, 248, 42),
    'purple': (131, 73, 174), 'plum': (82, 41, 106), 'lilac': (176, 102, 205),
    'orange': (249, 85, 2), 'amber': (255, 144, 3), 'red': (221, 8, 25),
    'stem': (51, 30, 44), 'dark': (41, 23, 44)
}
COL = {k: np.asarray(v)/255 for k, v in PALETTE.items()}
TEXEL = {'mask': 2.15, 'helmet': 1.18, 'feelers': .8, 'sensors': 1.4,
         'chest': 1.64, 'hubs': 1.55, 'links': .72, 'arms': .78, 'bridge': .78,
         'shell': 1.32, 'pods': 1.16, 'fin': 1.07, 'core': .94, 'abdomen': .76,
         'gunR': 1.1, 'gunL': 1.1, 'rack': 1.1, 'fingers': .88, 'feet': .9}
SHOULDER = np.array([.322, .002, 1.276])
ELBOW = np.array([.407, .046, 1.077])
BONES = {
    **BASE,
    'spine': ('hips', (0, .015, .780), (0, 0, .985)),
    'chest': ('spine', (0, 0, .985), (0, 0, 1.310)),
    'neck': ('chest', (0, 0, 1.310), (0, -.045, 1.43)),
    'head': ('neck', (0, -.045, 1.430), (0, -.255, 1.545)),
    'jaw': ('head', (0, -.147, 1.491), (0, -.295, 1.411)),
    'clavL': ('chest', (.115, .0, 1.26), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW),
    'foreL': ('armL', ELBOW, (.566, -.090, .992)),
    'handL': ('foreL', (.566, -.090, .992), (.842, -.29, .87)),
    'ear1L': ('head', (.054, -.025, 1.780), (.319, .104, 2.337)),
}
tail = [(0, .14, .356), (0, .38, .34), (0, .630, .32), (0, .82, .30),
        (0, .95, .25), (0, 1.07, .22), (0, 1.18, .20)]
for i, (a, b) in enumerate(zip(tail, tail[1:])):
    BONES[f'tail{i+1}'] = ('hips' if i == 0 else f'tail{i}', a, b)
BONE_R = {**RADII, 'arm': .065, 'fore': .06, 'ear1': .036}


def unit(v):
    return v / np.linalg.norm(v)


def basis(d):
    """軸に直交する一対。ねじの溝もこの座標で描く。"""
    d = unit(np.asarray(d))
    u = unit(np.cross(d, (0, 0, 1) if abs(d[2]) < .94 else (0, 1, 0)))
    return u, np.cross(d, u)


def spans(length, step):
    n = np.maximum(1, np.ceil(length/step).astype(int))
    i = np.repeat(np.arange(len(n)), n)
    f = (np.arange(len(i))-(n.cumsum()-n)[i])/n[i]
    return np.r_[i, len(n)-1], np.r_[f, 1.]


class Metal(Part):
    """断面をつないで作る装甲と回転体。端の面取りまで含めて法線を焼く。"""
    def __init__(self, name, bone, tris, only=False, step=.006):
        super().__init__(name, voxel=.00006, tris=tris, bone=bone, only=only)
        self.pieces = []
        self.step = step

    def loft(self, rings, mat='skin', *, half=False, curve=False, poly=True):
        g = np.asarray(rings, float)
        if poly:
            if not half:
                g = np.concatenate((g, g[:, :1]), axis=1)
            i, t = spans(np.linalg.norm(np.diff(g, axis=1), axis=2).max(0), self.step)
            g = g[:, i] + (g[:, i+1]-g[:, i])*t[None, :, None]
            if not half:
                g = g[:, :-1]
        # 圧縮前の密な格子は板ごとに閉じる。中心を通る断面だけ左右の境界を開ける。
        length = np.linalg.norm(np.diff(g, axis=0), axis=2).max(1)
        i, t = spans(length, self.step)
        if curve:
            knots = np.r_[0., length.cumsum()]
            g = PchipInterpolator(knots, g)(knots[i]+t*length[i])
        else:
            g = g[i] + (g[i+1]-g[i])*t[:, None, None]
        caps = []
        for r in g[[0, -1]]:
            c = (r[0]+r[-1])*.5 if half else r.mean(0)
            n = max(1, int(np.max(np.linalg.norm(r-c, axis=1))/self.step))
            caps.append(c+(r-c)*(np.arange(1, n)/n)[:, None, None])
        g = np.concatenate((caps[0], g, caps[1][::-1]))
        v = g.reshape(-1, 3)
        idx = np.arange(len(v)).reshape(g.shape[:2])
        # ふたの中心付近は周が短い。そこだけ頂点をまとめ、極細の三角形を避ける。
        cols = idx.shape[1] - int(half)
        for section in (idx[:len(caps[0])], idx[::-1][:len(caps[1])]):
            for j, row in enumerate(section):
                count = max(4, round(cols*(j+1)/(len(section)+1)))
                old = np.arange(len(row))
                ii = np.rint(np.rint(old*count/cols)*cols/count).astype(int)
                row[:] = row[ii % len(row)]
        adj = np.roll(idx, -1, 1)
        if half:
            idx, adj = idx[:, :-1], adj[:, :-1]
        a, b, c, d = (m.ravel() for m in (idx[:-1], adj[:-1], adj[1:], idx[1:]))
        f = [np.c_[a, b, c], np.c_[a, c, d]]
        for end in (0, -1):
            r = g[end]
            center = (r[0]+r[-1])*.5 if half else r.mean(0)
            cap = np.c_[idx[end], adj[end], np.full(idx.shape[1], len(v))]
            f.append(cap if end else cap[:, ::-1])
            v = np.vstack((v, center))
        f = np.vstack(f)
        f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2])]
        keep, remap = np.unique(f, return_inverse=True)
        v, f = v[keep], remap.reshape(-1, 3)
        if np.sum(v[f[:, 0]] * np.cross(v[f[:, 1]], v[f[:, 2]])) < 0:
            f = f[:, ::-1]
        self.pieces.append((v, f, mat))
        return self

    def turn(self, a, d, profile, mat='skin', *, half=False, curve=False):
        """軸方向の距離と半径で、縁の付いた円筒、ねじ頭、関節を作る。"""
        d = unit(np.asarray(d))
        u, v = basis(d)
        if half:
            u, v = np.cross(d, (1, 0, 0)), np.array([1., 0, 0])
        angle = np.pi if half else 2*np.pi
        n = max(24, int(angle*max(r for t, r in profile)/self.step))
        t = np.linspace(0, angle, n+half, endpoint=half)
        ring = np.cos(t[:, None])*u + np.sin(t[:, None])*v
        return self.loft([a+d*h+ring*r for h, r in profile], mat,
                         half=half, curve=curve, poly=False)

    def tube(self, a, b, r, mat, end=None, bevel=.004, half=False):
        a, b = np.asarray(a), np.asarray(b)
        length = np.linalg.norm(b-a)
        w = r if end is None else end
        s = min(bevel, length*.22)
        return self.turn(a, b-a, [(0, r-s), (s, r), (length-s, w), (length, w-s)],
                         mat, half=half)

    def oval(self, rows, mat, shape=None):
        """表から裏への半楕円。断面ごとに高さ・幅・奥行・軸の前後位置を指定。"""
        t = np.linspace(0, np.pi, 1+int(np.pi*max(p[1] for p in rows)/self.step))
        g = []
        for i, (z, w, d, y) in enumerate(rows):
            ring = np.c_[w*np.sin(t), y-d*np.cos(t), t*0+z]
            if shape:
                shape(ring, t, i)
            g.append(ring)
        return self.loft(g, mat, half=True, curve=True, poly=False)

    def mesh(self, half=False):
        v, f, colors, off = [], [], [], 0
        for p, t, mat in self.pieces:
            v.append(p)
            f.append(t+off)
            colors.append(np.full(len(p), list(PALETTE).index(mat)))
            off += len(p)
        self.colors = np.concatenate(colors)
        v = np.vstack(v)
        # 完全な平面の規則格子では縮約の誤差行列が特異になる。正中を固定し、
        # 格子間隔の千分の一だけ散らして、平面よりも稜線を優先して残す。
        seam = (abs(v[:, 0]) < 1e-7)
        v += np.random.default_rng(9).normal(size=v.shape)*.000004
        v[seam, 0] = 0
        self.tree = cKDTree(v) if np.ptp(self.colors) else None
        return v, np.vstack(f)

    def material_weights(self, P, names):
        weights = np.zeros((len(P), len(names)))
        if self.tree is None:
            weights[:, self.colors[0]] = 1
        else:
            weights[np.arange(len(P)), self.colors[self.tree.query(P)[1]]] = 1
        return weights


SENSOR = np.array([.124, -.118, 1.705])
SENSOR_D = unit(np.array([.657, -.57, .71]))


def head():
    h = Metal('helmet', 'head', 446, step=.0055)

    def brim(r, t, i):
        # 後頭部は一枚の裾広がりの板。顔の開口だけを切り上げる。
        f = np.maximum(np.cos(t), 0)
        w = ss(.73, .42, t)
        r[:, 2] += (.137*w + .009*np.sin(4*t)*f) * [1, 1, .94, .56, .16, 0, 0, 0, 0][i]
        r[:, 1] += .090*w*[1, 1, .82, .51, .11, 0, 0, 0, 0][i]

    h.oval([(1.379, .274, .230, -.013), (1.393, .289, .249, -.013),
            (1.423, .284, .249, -.018), (1.508, .258, .234, -.022),
            (1.627, .215, .200, -.030), (1.732, .154, .148, -.033),
            (1.792, .104, .106, -.032), (1.813, .060, .063, -.030),
            (1.817, .014, .016, -.029)], 'skin', brim)
    # V字の面頬を、兜の庇から前へ突き出す。中央を一段折って短い顎に絞る。
    m = Metal('mask', 'head', 370, step=.0031)
    sections = [
        (1.392, .018, -.299, .009, .000), (1.416, .079, -.316, .028, .014),
        (1.456, .137, -.334, .050, .030), (1.466, .141, -.339, .053, .030),
        (1.503, .146, -.340, .056, .032), (1.524, .143, -.341, .054, .035),
        (1.569, .132, -.326, .051, .063), (1.642, .124, -.264, .034, .016),
        (1.675, .073, -.206, .013, .003)
    ]
    m.loft([[(0, y, z), (.68*w, y+d*.47, z+.62*lift), (.82*w, y+d*.63, z+.72*lift),
             (w, y+d, z+lift), (.95*w, -.154, z+.021), (0, -.121, z+.013)]
            for z, w, y, d, lift in sections], 'mask', half=True)
    m.tube((0, -.177, 1.688), (0, -.236, 1.688), .040, 'ice', half=True)
    s = Metal('sensors', 'head', 424, step=.0043)
    s.turn(SENSOR, SENSOR_D, [(-.042,.075), (.016,.094), (.032,.094), (.046,.082)], 'dark')
    s.turn(SENSOR, SENSOR_D, [(.033,.068), (.049,.080), (.260,.089),
                              (.274,.084), (.279,.078)], 'green')
    a = Metal('feelers', 'ear1', 224, step=.005)
    path = spline([(.052, -.016, 1.775, .024), (.075, .003, 1.916, .022),
                   (.126, .031, 2.062, .018), (.218, .069, 2.222, .013),
                   (.338, .121, 2.362, .004)], 5)
    t = np.arange(24)*np.pi/12
    a.loft([p + r*(np.cos(t[:, None])*u + np.sin(t[:, None])*v)
            for (*p, r), axis in zip(path, np.gradient(path[:, :3], axis=0))
            for u in [unit(np.cross(axis, (0,1,0)))] for v in [np.cross(unit(axis), u)]], 'stem', poly=False)
    return [h, m, s, a]


def thorax():
    c = Metal('chest', 'chest', 308, step=.0045)
    rows = [(1.084, .116, -.119, .100), (1.103, .149, -.158, .130),
            (1.157, .185, -.208, .157), (1.179, .187, -.214, .158),
            (1.307, .146, -.161, .132), (1.351, .107, -.092, .087)]
    c.loft([[(0, a, z), (w*.70, a, z), (w*.92, .77*a, z), (w, .40*a, z),
             (w, .63*b, z), (.81*w, b, z), (0, b, z)]
            for z, w, a, b in rows], 'green', half=True)
    # 背中の台形の蓋
    c.loft([[(0, y, z), (w, y, z), (w+.014, y-.009, z), (w+.014, .084, z),
             (0, .084, z)] for z, w, y in [
                 (1.141,.098,.159), (1.153,.106,.173), (1.299,.077,.145),
                 (1.310,.069,.132)]], 'green', half=True)
    joints = Metal('links', 'chest', 224)
    joints.tube((0, 0, .947), (0, 0, 1.125), .077, 'joint', half=True)
    joints.tube((0, -.033, 1.270), (0, -.051, 1.473), .044, 'stem', half=True)
    joints.tube((.126, 0, 1.254), (.266, 0, 1.269), .066, 'joint')
    hub = Metal('hubs', 'chest', 538, step=.0044)
    hub.turn(SHOULDER, (0, -1, 0), [(-.131,.085), (-.127,.099), (-.102,.106),
             (-.080,.122), (.002,.129), (.070,.119), (.092,.107),
             (.111,.102), (.121,.087)], 'orange')
    arm = Metal('arms', 'arm', 92, step=.005)
    elbow = Metal('elbows', 'arm', 96, step=.005)
    arm.tube(SHOULDER, ELBOW+.118*(SHOULDER-ELBOW), .055, 'purple', .058)
    elbow.turn(ELBOW, (1, 0, 0), [(-.046, .020), (-.024, .049), (.005,.055),
             (.030,.049), (.049,.029)], 'joint')
    bridge = Metal('bridge', 'fore', 148, step=.005)
    bridge.tube(ELBOW, (.546, -.084, .997), .041, 'purple', .072)
    return [c, joints, hub, arm, elbow, bridge]


def wings():
    # 翼の折り目の両側を異なる勾配にし、前後とも根元に小さい刃を重ねる。
    w = Metal('wing', 'chest', 308, step=.007)
    rows = [(.282,.040,1.315,1.371,.023), (.313,.074,1.317,1.503,.043),
            (.337,.109,1.319,1.549,.050), (.562,.266,1.335,1.710,.044),
            (.581,.280,1.360,1.722,.036), (.774,.426,1.800,1.820,.007)]
    g = []
    for x, y, low, high, d in rows:
        mid = low+.57*(high-low)
        g.append([(x, y, low), (x,y-d*.34,low+.006), (x,y-d,mid),
                  (x,y-d*.30,high-.008), (x,y,high), (x,y+d,mid)])
    w.loft(g, 'leaf')
    w.loft([[(x, y-.65*d, z-r), (x, y-d, z), (x,y-.62*d,z+r),
             (x,y+.53*d,z+r), (x,y+.97*d,z), (x, y+.6*d,z-r)]
            for x,y,z,r,d in [(.317,.066,1.345,.023,.046), (.374,.121,1.383,.065,.066),
                              (.431,.157,1.456,.061,.083), (.573,.215,1.613,.005,.030)]],
           'green')
    return w


def bevel_rect(a, b, s):
    return np.array([(-a+s,-b),(a-s,-b),(a,-b+s),(a,b-s),
                     (a-s,b),(-a+s,b),(-a,b-s),(-a,-b+s)])


# 砲身の座標。u は射出口側、v は奥、w は上。肘を軸に腕の構えに合わせる。
GUN = {}
for key, start, angles in [
    ('gunR', (.112, -.111, -.004), (23, 8, -22)),
    ('gunL', (.105, -.097, -.009), (15, 10, -32))
]:
    pivot = rot(26)
    GUN[key] = (ELBOW+pivot @ start, pivot @ rot(*angles))


def weapons():
    out = []
    for name, (origin, frame) in GUN.items():
        def local(u, v, w):
            return origin + frame @ [u, v, w]

        def casing(p, sections, material='skin'):
            p.loft([[local(u, v, w) for v, w in shape] for u, shape in sections], material)

        def box(p, a, b, d, h, z=0., material='skin'):
            casing(p, [(u, bevel_rect(d-s, h-s, .010) + [0, z])
                       for u, s in [(a,.012),(a+.013,0),(b-.013,0),(b,.012)]], material)

        if name == 'gunR':
            # 右は六連装。白い箱の内側に奥まった黒い砲口板。
            g = Metal(name, 'fore', 260, only='R', step=.0049)
            bracket = Metal('bracket', 'fore', 124, only='R', step=.005)
            box(g, -.049, .083, .136, .127, -.018)
            box(g, .066, .525, .147, .167, .007)
            box(bracket, -.038, .077, .104, .048, .120, 'dark')
            box(bracket, -.032, .111, .100, .028, -.159, 'dark')
            out.append(bracket)
        else:
            # 左の三角砲は白い両端の間から赤白のパネルが一段下がる。
            g = Metal(name, 'fore', 296, only=True, step=.0055)
            triangle = np.array([(-.138,.127), (-.121,.144), (.139,.063),
                                 (.144,.040), (-.104,-.176), (-.132,-.168)])
            casing(g, [(u, triangle*r) for u,r in [(-.046,.90),(-.034,1),
                                                   (.628,1),(.640,.90)]])
            for start, end in [(-.055,.058), (.515,.658)]:
                casing(g, [(u, triangle*r) for u,r in [(start,1.04),(start+.013,1.15),
                                                        (end-.013,1.15),(end,1.04)]])
            top = Metal('rack', 'fore', 354, only=True, step=.004)
            for u in np.linspace(.037, .562, 8):
                a = local(u, -.006, .072)
                b = local(u, -.046, .223)
                top.tube(a, b, .035, 'stem')
            out.append(top)
        out.append(g)
    return out


def body():
    b = Metal('core', 'hips', 460, step=.006)
    b.oval([(.181, .103, .109, .060), (.210, .228, .23, .060),
            (.290, .313, .288, .062), (.401, .332, .295, .055),
            (.616, .312, .281, .006), (.826, .255, .224, -.006),
            (.952, .171, .155, -.002), (.999, .105, .096, 0),
            (1.004, .090, .085, 0)], 'purple')
    collar = Metal('collar', 'hips', 88)
    collar.turn((0, 0, .990), (0, 0, 1), [(-.008,.118), (.012,.118), (.030,.104)],
                'dark', half=True)
    return [b, collar]


CUFFS = [
    (np.array([.250,-.224,.949]), rot(5,44,-15), .109,.096,.092),
    (np.array([.278,-.241,.606]), rot(7,52,-18), .151,.110,.117)
]


def small_arms():
    # 腹の前で内へ畳んだ二対の小腕。上の三指と下の二指を別々の円筒に。
    gauntlet = Metal('cuffs', 'hips', 390, step=.0055)
    hand = Metal('fingers', 'hips', 436, step=.0046)
    hinges = Metal('hinges', 'hips', 184, step=.0055)
    for i, (o, frame, width, depth, length) in enumerate(CUFFS):
        top = i == 0
        if top:
            fingers = [(-.065, .028, .061), (0, .034, .082), (.066, .028, .063)]
            anchor = (.174, -.067, .862)
        else:
            fingers = [(-.047,.045,.089), (.046,.045,.087)]
            anchor = (.231, -.069, .677)
        rings = []
        for z, s in [(-length,.012),(-length+.012,0),(length-.014,.007),(length,.021)]:
            rings.append([o+frame @ [x,y,z] for x,y in
                          bevel_rect(width-s, depth-s, .016)])
        gauntlet.loft(rings,'green')
        for x, r, l in fingers:
            a = o + frame @ [x, -.029, -length+.016]
            hand.tube(a, a+frame @ [0, -.038, -l-.014], r,
                      'dark' if top else 'green', bevel=.006)
        hinges.tube(anchor, o+frame @ [0, .030, .045], .061, 'joint')
    hinges.tube((.221,-.100,.693), (.266,-.241,.687), .066, 'ice')
    return [gauntlet, hand, hinges]


def legs():
    # 白い足甲は内側から紫の足先に覆いかぶさるアーチ。
    f = Metal('feet', 'hips', 440, step=.006)
    joint = Metal('knees', 'hips', 112, step=.006)
    q = [(.0,-1), (.58,-.98), (.90,-.78), (1,-.56), (1,.55), (.85,.88),
         (.5,1), (-.40,1), (-.9,.75), (-1,.37), (-1,-.54), (-.68,-.91)]
    rows = [(.085,.495,.128,.191),(.105,.491,.146,.209),(.199,.468,.171,.220),
            (.298,.417,.188,.213),(.388,.347,.168,.166),(.434,.284,.122,.127)]
    f.loft([[(x+u*w+.068*ss(-.3,1.,v), .048+v*d-.071*(z-.240), z+max(-u,0)*lift) for u,v in q]
            for (z,x,w,d),lift in zip(rows,[.018,.017,.045,.035,.006,.001])],
           'skin', curve=True)
    joint.tube((.190,0,.298), (.500,.053,.214), .143, 'purple', .154)
    toes = Metal('toes','hips', 288, step=.005)
    for x, y in ((.440,-.067), (.554,-.060), (.614,.156)):
        toes.turn((x, y, 0), (0,0,1), [(.005,.043),(.013,.049),(.107,.046)], 'purple')
    return [f, joint, toes]


# 広い後端の紫の腹と、それをまたぐ白い殻。両端で裾が上がる。
SHELL_Y = .618


def shell_edge(t):
    return .257+.180*ss(.63, 1., -np.cos(t))+.044*ss(.73, 1., np.cos(t))


PODS = [(np.array(a), np.array(b)) for a, b in [
    ((.260,.623,.221), (.533,.846,.172)),
    ((.246,.747,.218), (.462,.970,.163)),
    ((.199,.843,.211), (.356,1.062,.153))
]]


def tail_parts():
    # 殻の前端では腹の上側だけを内に引き、下側は胴につながる太さを保つ。
    def under_rim(r, t, i):
        inset = (0, 0, .004, .060, .121, .103, .022)[i]
        r[:, 1] += inset*ss(.12, .88, np.cos(t))

    body = Metal('abdomen', 'tail1', 464, step=.008)
    body.oval([(.034, .081, .140,.579), (.060,.213,.322,.570), (.128,.299,.406,.579),
               (.243,.334,.462,.571), (.375,.300,.437,.579), (.507,.226,.341,.580),
               (.548,.047,.096,.581)], 'plum', under_rim)
    shell = Metal('shell', 'tail1', 660, step=.006)
    def curve(r,t,i):
        r[:,2] += (shell_edge(t)-.257)*[1,1,.89,.64,.40,.12,0,0,0][i]
        # 殻の曲率に沿った二本の折り返し
        r[:,2] -= .005*np.exp(-((abs(np.cos(t))-.52)/.043)**2)
    shell.oval([(.258,.352,.399,SHELL_Y), (.291,.378,.427,SHELL_Y),
                (.344,.379,.425,SHELL_Y), (.431,.344,.393,SHELL_Y),
                (.544,.293,.325,SHELL_Y), (.616,.224,.250,SHELL_Y),
                (.661,.149,.170,SHELL_Y), (.684,.080,.090,SHELL_Y),
                (.691,.022,.024,SHELL_Y)], 'skin', curve)
    fin = Metal('fin', 'tail1', 216, step=.006)
    # 後ろに張り出すV字の刃。背面にもう一本、根元から低い峰を出す。
    fin.loft([[(x-w,y,z), (x,y-d,z), (x+w,y,z), (x+.23*w,y+d,z),
               (x-.13*w,y+d*1.04,z)]
              for x,y,z,w,d in [(.062,.808,.555,.042,.069), (.083,.786,.633,.050,.096),
                                (.145,.704,.829,.069,.092), (.141,.679,.904,.047,.066),
                                (.120,.632,.989,.006,.009)]], 'green')
    fin.loft([[(x-w,y,z), (x,y-w,z), (x+w,y,z), (x,y+w,z)]
              for x,y,z,w in [(.063,.846,.577,.037), (.086,.882,.643,.033),
                              (.122,.801,.840,.004)]], 'leaf')
    pod = Metal('pods', 'tail1', 616, step=.005)
    for a,b in PODS:
        d = np.linalg.norm(b-a)
        pod.turn(a,b-a,[(-.059,.059), (.056,.065), (d-.012,.073), (d,.064)],'green')
    return [body,shell,fin,pod]


def parts():
    return [*head(), *thorax(), wings(), *weapons(), *body(), *small_arms(),
            *legs(), *tail_parts()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def mix(c, color, a):
    color = COL[color] if isinstance(color, str) else np.asarray(color)
    return c+(color-c)*np.clip(a, 0., 1.)[:, None]


def line(x, w, feather=.0024):
    return ss(w+feather, w-feather, abs(x))


def rect(x, y, w, h, r=.0):
    u, v = abs(x)-w+r, abs(y)-h+r
    return np.hypot(np.maximum(u, 0), np.maximum(v, 0))+np.minimum(np.maximum(u,v),0)-r


def screw(c, x, z, r, angle, mask):
    """白いねじ頭、青い縁、溝の片側の反射。"""
    u = (x*np.cos(angle)-z*np.sin(angle))/r
    v = (x*np.sin(angle)+z*np.cos(angle))/r
    d = np.hypot(u,v)
    c = mix(c, 'ink', ss(1.19, .94, d)*mask)
    c = mix(c, 'ice', ss(1.05, .9, d)*mask)
    c = mix(c, 'skin', ss(1., .79, d)*(.7+.29*ss(-.25,.55,z/r))*mask)
    c = mix(c, 'ink', ss(.83,.69,abs(u))*ss(.19,.105,abs(v))*mask)
    return c


def enamel(C, N):
    nx, ny, nz = N.T
    up, dn = ss(.19, .78, nz), ss(.06, -.66, nz)
    white = (C[:, 1] > .93) & (C[:, 2] > .92)
    green = (C[:, 1] > .46) & (C[:, 2] < .16) & ~white
    purple = (C[:, 2] > .68) & (C[:, 1] < .34)
    c = mix(C, 'ice', white*(.3*ss(.47, .94, abs(nx))+.74*dn))
    c = mix(c, 'shadow', white*.45*ss(-.47, -.82, nz))
    c = mix(c, 'lime', green*(.52*up+.13*ss(.66,.95,abs(ny))))
    c = mix(c, 'leaf', green*(.77*dn+.18*ss(.62,.96,abs(nx))))
    c = mix(c, 'lilac', purple*.52*up)
    c = mix(c, 'plum', purple*.55*dn)
    return c


def face_paint(part, P, N, c):
    x,y,z = P.T
    nx,ny,nz = N.T
    if part == 'helmet':
        edge = 1.384+.14*ss(.11,.078,x)*ss(-.03,-.16,y)
        c = mix(c, 'shadow', .91*ss(edge+.027,edge-.004,z))
        c = mix(c, 'skin', .58*line(z-edge-.036,.004))
        c = mix(c, 'ice', .55*ss(.41,.81,abs(nx))*ss(1.63,1.42,z))
        c = mix(c, 'shadow', .65*ss(.178,.105,x)*ss(1.575,1.427,z)*ss(-.02,-.17,y))
        return c
    if part == 'mask':
        c = mix(c, 'shadow', .66*ss(.31,.87,abs(nx))+.36*ss(-.01,-.4,nz))
        c = mix(c, 'ice', .91*ss(1.453,1.408,z))
        c = mix(c, 'skin', .47*ss(1.526,1.58,z)*ss(.137,.091,x))
        cheek = x-.115-.27*(1.586-z)
        c = mix(c,'shadow',.72*ss(-.012,.011,cheek)*ss(1.417,1.506,z))
        c = mix(c,'skin',.62*line(z-1.534-.225*x,.004))
        f = ss(-.227,-.28,y)
        # V字スリットを上下の白いエッジではさむ。
        d = rect(x, z-1.485-.245*x, .106, .018, .003)
        c = mix(c, 'skin', f*ss(.013,.005,d))
        c = mix(c, 'shadow', f*ss(.010,.003,d))
        c = mix(c, 'ink', f*ss(.005,0,d))
        c = mix(c, 'orange', f*ss(.002,-.002,d))
        c = mix(c, [.98,.31,0], .52*f*ss(.035,.084,x)*ss(-.003,-.009,d))
        c = mix(c, 'amber', f*ss(0,-.006,d)*ss(.092,.0,x))
        c = mix(c, [1.,.997,.64], .98*f*ss(.026, .002, x)*ss(-.001,-.009,d))
        marker = rect(x,z-1.580,.021,.041,.005)
        c = mix(c, 'shadow', ss(.012,.004,marker)*f)
        c = mix(c, 'orange', ss(.003,-.002,marker)*f)
        c = mix(c, 'amber', ss(.0,-.009,marker)*f)
        c = mix(c, [1.,1.,.7], line(z-1.575,.010,.015)*ss(-.003,-.014,marker)*f)
        return screw(c, x, z-1.688, .036, np.pi/2, ss(-.17,-.21,y)*ss(1.630,1.654,z))
    if part == 'sensors':
        q = P-SENSOR
        h = q @ SENSOR_D
        u, v = basis(SENSOR_D)
        a,b = q @ u, q @ v
        mask = ss(.255,.278,h)
        c = mix(c, 'leaf', ss(.072,.058,h)*ss(.038,.054,h))
        c = mix(c, 'lime', .85*ss(.243,.266,h))
        return screw(c, a,b,.069,.48,mask)
    return mix(c, [.49,.30,.28], .47*line(nx+.47,.14,.14)*ss(-.05,-.41,ny))


def bulbs(x, z):
    # 四段、3・4・5・6 個。中心から外への距離で鏡写しにする。
    j = np.clip(np.rint((1.281-z)/.0295),0,3)
    i = np.clip(np.rint(x/.0365-j%2*.5),0,1+j//2)+j%2*.5
    return x-.0365*i, z-1.281+.0295*j


def hatch(x, z):
    return rect(x, z-1.228, .080-.185*(z-1.218), .067, .014)


def chest_paint(part, P, c):
    x,y,z = P.T
    if part == 'hubs':
        u, v = x-SHOULDER[0], z-SHOULDER[2]
        r = np.hypot(u,v)
        s = ss(.049,.096,abs(y))
        c = mix(c,'amber',.53*ss(-.06,.11,v))
        c = mix(c,[.73,.202,.006], .62*ss(.018,-.108,v))
        c = mix(c,'ink',s*line(r-.101,.004))
        c = mix(c,'amber',s*line(r-.092,.003))
        c = mix(c,[1.,.90,.37],.75*s*line(np.hypot(u+.042,v-.056),.013,.006))
        return screw(c,u,v,.039,np.where(y<0,-1.25,.56),s)
    front = ss(-.104,-.16,y)
    a,b = bulbs(x,z)
    r = np.hypot(a,b)
    c = mix(c,'leaf', front*ss(.026,.017,np.hypot(a,b+.005)))
    c = mix(c,'ice', front*ss(.0198,.014,r))
    c = mix(c,'skin', front*ss(.017,.010,r))
    c = mix(c,'lime',front*.8*line(z-1.164,.004))
    d = hatch(x,z)
    rear = ss(.115,.134,y)
    c = mix(c,'lime',rear*.64*ss(.017,.010,d))
    c = mix(c,'leaf',rear*ss(.010,.005,d))
    c = mix(c,'joint',rear*ss(.005,-.001,d))
    c = mix(c,'green',rear*ss(-.002,-.008,d))
    r = np.hypot(x,z-1.244)
    c = mix(c,'leaf',rear*ss(.031,.025,r))
    c = mix(c,'lime',rear*ss(.027,.020,r))
    c = mix(c,'green',rear*ss(.023,.016,r))
    return mix(c,'leaf',rear*line(z-1.244,.004)*ss(.023,.017,r))


def local_gun(name, p):
    center, rotation = GUN['gunL' if name == 'rack' else name]
    return ((p-center) @ rotation).T


def gun_detail(name, p):
    u,v,w = local_gun(name,p)
    if name == 'gunR':
        panel = rect(u-.316,w-.002,.126,.094,.008)
        side = ss(.115,.139,abs(v))*ss(.522,.508,u)
        end = ss(.511,.523,u)
        hole = np.hypot(abs(v)-.055, w-.007-.089*np.clip(np.rint((w-.007)/.089),-1,1))
    else:
        panel = rect(u-.289,w+.100,.216,.059,.004)
        side = np.maximum(ss(-.10,-.132,v),ss(.003,.022,v-.98*w))
        side *= ss(.049,.065,u)*ss(.525,.508,u)
        end = ss(.643,.656,u)
        hole = np.minimum(np.hypot(v+.060,w+.076),
                          np.minimum(np.hypot(v+.075,w-.060),np.hypot(v-.056,w-.030)))
    return panel,side,end,hole


def gun_paint(name, p, c):
    u,v,w = local_gun(name,p)
    if name == 'rack':
        a = u-.037-.075*np.clip(np.rint((u-.037)/.075),0,7)
        r = np.hypot(a,.966*(v+.046)+.256*(w-.223))
        top = ss(.209,.221,w-.265*(v+.046))
        c = mix(c,[.43,.28,.42],top)
        c = mix(c,'ink',top*ss(.030,.022,r))
        return c
    panel,side,end,hole = gun_detail(name,p)
    if name == 'gunR':
        stripe = (.348-u-1.0*w)/.177
        c = mix(c,'ice',.61*ss(.102,.14,abs(v))*ss(.138,.12,w))
        mouth = rect(v,w-.006,.105,.136,.026)
        c = mix(c,'shadow',end*ss(.016,.006,mouth))
        c = mix(c,'ink',end*ss(.005,-.002,mouth))
    else:
        stripe = (u+np.where(v>-.1,-.84,.78)*w-.026)/.172
        mouth = rect(u-.285,w,.257,.161,.008)
        c = mix(c,'ice',.46*end)
        c = mix(c,'shadow',.73*line(mouth,.006)*ss(-.101,-.138,v))
    # 肘の差し込み口。後ろから見える白い側板に沿った段と暗い内周。
    socket = ss(-.023,-.047,u)
    opening = rect(v-.016,w+.011,.079,.092,.022)
    if name == 'gunL':
        opening = np.maximum(opening,v-.94*w-.049)
    c = mix(c,'ice',.67*socket)
    c = mix(c,'shadow',.93*socket*line(opening,.005))
    c = mix(c,'skin',.65*socket*line(opening-.009,.004))
    c = mix(c,'shadow',.87*socket*line(np.hypot(v-.016,w)-.060,.006))
    c = mix(c,'shadow', side*ss(.009,-.001,panel))
    c = mix(c,'ice', side*ss(-.002,-.010,panel))
    c = mix(c,'skin', side*.58*line(panel-.011,.004))
    c = mix(c,'red', side*ss(-.003,-.011,panel)*ss(.263,.232,abs(stripe%1-.5)))
    c = mix(c,'ink', end*ss(.049,.038,hole))
    c = mix(c,[.53,.005,.042],end*ss(.042,.035,hole))
    c = mix(c,'red', end*ss(.035,.025,hole))
    c = mix(c,[1.,.26,.18],end*ss(.023,.004,hole)*.85)
    return c


def shell_marks(x,y,z):
    phi = np.arctan2(x*.427,(SHELL_Y-y)*.378)
    edge = z-shell_edge(phi)
    # 斜めから見てもつながる帯と、各装甲板を留めるねじ。
    band = abs(phi-np.pi*.5)
    joint = np.minimum(abs(band-.32),abs(band-.68)) * np.maximum(.054,x)
    joint += .045*ss(.58,.64,z)
    u = .330*(band-.466)
    v = (z-.357)*1.05
    u2,v2 = .302*(band-.969), (z-.456)*1.18
    alt = abs(u2)<abs(u)
    return edge, joint, np.where(alt,u2,u), np.where(alt,v2,v)


def shell_paint(P, c):
    x,y,z = P.T
    edge,joint,u,v = shell_marks(x,y,z)
    c = mix(c,'ice',ss(.056,.026,edge))
    c = mix(c,'shadow',ss(.022,.006,edge))
    c = mix(c,'skin',.84*line(edge-.042,.006))
    c = mix(c,'ice',.86*line(joint,.012))
    c = mix(c,'shadow',.89*line(joint,.0045))
    c = mix(c,'skin',.87*line(joint-.013,.004))
    # 縁から立ち上がる短い二本の切り欠き。
    t = abs(np.arctan2(x*.427,(SHELL_Y-y)*.378)-np.pi*.5)
    slot = line(abs(.29*(t-.728)+.23*(z-.408))-.016,.004)*line(z-.423,.026,.009)
    c = mix(c,'shadow',slot)
    c = mix(c,'ice',.56*ss(.09,.026,edge))
    return screw(c,u,v,.024,-.94,np.ones(len(P)))


def pod_paint(P, c):
    for i,(a,b) in enumerate(PODS):
        d = unit(b-a)
        u,v = basis(d)
        q = P-b
        x,z = q @ u, q @ v
        f = ss(.081,.072,np.hypot(x,z))*ss(-.06,-.014,q @ d)
        c = mix(c, 'leaf',f)
        c = mix(c, 'lime',f*line(q @ d+.013,.004))
        c = screw(c,x,z,.053,[.51,.28,-.10][i],f*ss(-.012,-.003,q @ d))
    return c


def paint(part, P, N, C, noise):
    x,y,z = P.T
    nx,ny,nz = N.T
    c = enamel(C,N)
    if part in ('helmet','mask','sensors','feelers'):
        return face_paint(part,P,N,c)
    if part in ('chest','hubs'):
        return chest_paint(part, P, c)
    if part in ('gunR','gunL','rack'):
        return gun_paint(part, P, c)
    if part == 'shell':
        return shell_paint(P, c)
    if part == 'pods':
        return pod_paint(P, c)
    if part == 'wing':
        ridge = 1.410+.915*(x-.33)
        c = mix(c, 'green', .78*ss(ridge-.011,ridge+.015,z)*ss(.72,.4,C[:,0]))
        c = mix(c, 'lime', .80*line(z-ridge,.006)*ss(.275,.48,x))
        c = mix(c, 'leaf', .63*ss(ridge-.028,ridge-.18,z))
        # 背面は下の面が明るい。二枚目の刃が重なるところに濃い緑の境界を置く。
        rear = ss(-.08,.2,ny)
        plate = ss(.285,.33,C[:,0])
        c = mix(c,'green',.66*rear*ss(ridge+.01,ridge-.018,z))
        c = mix(c,'leaf',.74*rear*ss(ridge-.012,ridge+.015,z))
        c = mix(c,'lime',.50*plate*ss(.27,.82,nz))
        c = mix(c,'leaf',.90*plate*ss(-.18,-.7,nz))
        tip = z-(1.611+1.12*(x-.573))
        c = mix(c,[.98,1.,.69],.77*line(tip,.005)*ss(.56,.49,x)*plate)
        high = 1.552+.64*(x-.338)
        return mix(c,'lime',.90*line(z-high+.012,.005)*ss(.34,.38,x))
    if part == 'fin':
        h = x-.074-.295*(z-.573)+.059*ss(.84,1.,z)
        c = mix(c,'lime',.53*ss(.005,.045,h))
        c = mix(c,'leaf',.83*ss(.003,-.020,h))
        c = mix(c,'lime',.7*line(h-.020,.006)*ss(.676,.84,z))
        return mix(c,'leaf',.67*line(h+.012,.005)*ss(.881,.655,z))
    if part == 'abdomen':
        c = mix(c,[.411,.202,.472],.54*ss(.083,.35,z))
        return mix(c,'plum',.72*ss(.215,.1,z))
    if part == 'core':
        c = mix(c,'plum',.8*ss(.55,.354,z)+.32*ss(.03,.22,y))
        c = mix(c,'purple',.91*ss(.365,.352,z-.47*x*x))
        c = mix(c,'lilac',.58*line(z-.352-.47*x*x,.005))
        groove = rect(x,z-.665,.014,.231,.012)
        c = mix(c,'plum',.58*ss(.006,.0,groove))
        c = mix(c,'purple',.68*ss(.0,-.006,groove))
        return screw(c,x-.093,z-.958,.022,.93,ss(.038,.117,y))
    if part == 'feet':
        # 内寄りの面だけ青い影に落とし、足甲の曲がりに沿って細く照り返す。
        rim = x+.62*(z-.16)-.415
        c = mix(c,'ice',.68*ss(.02,-.02,rim)+.38*ss(.76,.23,abs(ny)))
        c = mix(c,'skin',.87*line(rim,.008)*ss(.025,.075,abs(y)))
        return mix(c,'ice',.55*ss(.103,.085,z))
    if part == 'cuffs':
        # 指が出る穴の内縁、下端の照り返し、斜めの面の陰影。
        for i,(o,frame,width,depth,length) in enumerate(CUFFS):
            u,v,w = ((P-o) @ frame).T
            part_mask = (z>.782) if i==0 else (z<=.782)
            d = rect(u,v,width,depth,.015)
            face = (N @ frame)[:,1]
            edge = np.minimum(abs(d+.013),abs(abs(w)-length+.012))
            c = mix(c, 'leaf',part_mask*.66*ss(-.64,-.08,face))
            c = mix(c, 'lime',part_mask*.73*line(edge,.006,.003))
            c = mix(c,[.96,1.,.67],part_mask*.85*line(w+length-.014,.005)*ss(-.03,-.092,v))
            c = mix(c,[.112,.224,.013],part_mask*ss(-length+.009,-length+.001,w)*ss(-.013,-.020,d))
    return c


def relief(part, q):
    x,y,z = q.T
    if part == 'mask':
        visor = rect(x,z-1.485-.245*x,.106,.018,.003)
        led = rect(x,z-1.580,.021,.041,.005)
        return -.005*ss(.011,.002,np.minimum(visor,led))*ss(-.22,-.28,y)
    if part == 'chest':
        dx,dz = bulbs(x,z)
        lamp = np.maximum(.019**2-dx**2-dz**2,0)**.5
        return .74*lamp*ss(-.115,-.154,y)+.004*ss(.004,-.005,hatch(x,z))*ss(.12,.14,y)
    if part == 'shell':
        edge, joint, u, v = shell_marks(x,y,z)
        return -.004*line(joint,.004,.005)+.005*ss(.026,.014,np.hypot(u,v))
    if part == 'core':
        return .007*ss(.005,-.008,rect(x,z-.665,.014,.231,.012))
    if part in ('gunR','gunL'):
        panel, side, end, hole = gun_detail(part,q)
        return -.007*ss(.003,-.012,panel)*side-.013*ss(.047,.027,hole)*end
    return np.zeros(len(q))


def detail(part, HP, HN, Scales, noise):
    rough = {'helmet': .43, 'shell': .43, 'wing': .34, 'sensors': .32,
             'hubs': .31, 'cuffs': .33, 'pods': .31, 'core': .39}.get(part,.46)
    return lambda q: (relief(part,q), np.ones(len(q)), np.full(len(q), .5),
                      np.full(len(q), rough))
