"""咲津鬼・北【覚醒】。銀角と赤い髪紐、金晶を抱く岩の左腕、紫の胴着と膝下の箱ひだ。"""
import numpy as np
from scipy.interpolate import PchipInterpolator

import human as H
import satsuki_ssr as S
from satsuki_ssr import MOTION, CRISP, Surface, Solid, Strands, rgb, band, unit, sheets
from sculpt import Blade, rot, smoothstep as ss

NAME = 'satsuki_ssr_awake'
EXTRA = {'bound': 1.60, 'glow': .46, 'dim': .55}
SHADE = (.92, .84, .81)
PALETTE = {
    **S.PALETTE, 'skin': (237, 151, 125), 'hair': (181, 105, 54),
    'honey': (71, 26, 13), 'sheen': (255, 215, 137),
    'red': (145, 42, 34), 'redlight': (234, 84, 61),
    'navy': (80, 29, 116), 'edge': (35, 10, 58), 'silk': (112, 56, 148),
    'stone': (160, 128, 108), 'darkstone': (69, 46, 40), 'quartz': (233, 198, 167),
    'ochre': (104, 54, 16), 'gleam': (255, 244, 187),
}
COL, mix = H.mixer(PALETTE)
TEXEL = {**S.TEXEL, 'face': 4.12, 'pony': 1.32, 'tunic': 1.48, 'trim': 1.4,
         'armL': 1.04, 'armR': 1.22, 'legsL': 1.0, 'legsR': 1.0, 'knot': 1.4}

# 右の手のひらは腰に、左の手首から先は石の爪。骨の構成は通常版と共通。
WRIST_R = (.138, .031, 1.238)
KNEE_R = (-.159, -.015, .689)
ANKLE_R = (-.185, .034, .139)
BONES = {**S.BONES,
         'foreR': ('armR', S.right(S.R_ELBOW), S.right(WRIST_R)),
         'handR': ('foreR', S.right(WRIST_R), (-.024, -.037, 1.187)),
         'thighR': ('hips', S.right(S.HIP), KNEE_R),
         'shinR': ('thighR', KNEE_R, ANKLE_R),
         'footR': ('shinR', ANKLE_R, (-.247, -.125, .043))}
BONE_R = {**S.BONE_R, 'arm': .091, 'fore': .083, 'clav': .079}


def tunic():
    # 首から腰まで一枚の厚い布。背中側だけ肩甲骨にかかる生地をふくらませる。
    p = Surface('tunic', 'navy', 468, ['hips', 'spine', 'chest', 'neck', 'clav'])
    p.rings([
        (1.724, 0, .006, .047, .047), (1.660, 0, .006, .050, .051),
        (1.636, 0, .011, .057, .056), (1.626, 0, .011, .067, .062),
        (1.604, 0, .014, .138, .085), (1.579, 0, .018, .194, .108),
        (1.532, 0, .012, .198, .124), (1.459, 0, .007, .192, .130),
        (1.395, 0, .009, .185, .123), (1.352, 0, .012, .170, .116),
        (1.319, 0, .014, .156, .109), (1.256, 0, .014, .146, .101),
        (1.214, 0, .015, .149, .105), (1.177, 0, .016, .163, .116),
        (1.164, 0, .016, .178, .137), (1.129, 0, .016, .183, .140),
        (1.120, 0, .016, .180, .136),
        (1.105, 0, .016, .145, .108), (1.042, 0, .016, .142, .102),
    ], half=True, sides=89)
    return p


def fittings():
    # 背中の小さな結び目と左右に開いた紐の端。前は縁取りが集まる金色の留め具。
    k = Solid('knot', 'navy', 132, .0022, ['chest', 'spine'])
    k.ball((0, .132, 1.348), (.025, .022, .020))
    k.add(Blade((.009, .133, 1.351), (.042, .145, 1.288),
                .010, .020, .008, .011, (0, 1., .2)), k=.004, mirror=True)
    c = Surface('trim', 'gold', 92, ['chest', 'spine'])
    c.rings([(1.428, 0, -.118, .005, .007), (1.393, 0, -.116, .008, .009),
             (1.372, 0, -.118, .019, .015), (1.351, 0, -.121, .008, .008),
             (1.344, 0, -.118, .012, .010), (1.321, 0, -.116, .003, .004)],
            half=True, sides=13)
    return [k, c]


def arms():
    # 三角筋、上腕、前腕の張りと肘のくびれをつなぐ。肩口は身頃の中まで入れる。
    l = Solid('armL', 'skin', 392, .0039, ['clav', 'arm', 'fore'], only=True)
    l.chain([(.129, .018, 1.557, .057), (.186, .018, 1.536, .074),
             (.202, .023, 1.482, .069), (.226, .030, 1.399, .072),
             (*S.ELBOW, .052), (.259, .042, 1.224, .064),
             (.282, .059, 1.124, .054), (*S.WRIST, .045)], n=4, k=.012)
    l.ball((.183, .015, 1.532), (.092, .093, .071), rot(0, 35), k=.021)
    l.ball((.217, -.010, 1.414), (.065, .059, .104), rot(-3, -18), k=.017)
    l.ball((.235, .063, 1.420), (.058, .054, .094), rot(-6, -17), k=.016)
    r = Solid('armR', 'skin', 668, .0029, ['clav', 'arm', 'fore', 'hand'], only='R')
    r.chain([(.127, .018, 1.556, .057), (.190, .019, 1.525, .075),
             (.254, .030, 1.424, .071), (.319, .048, 1.352, .056),
             (*S.R_ELBOW, .050), (.288, .057, 1.289, .055),
             (.219, .044, 1.259, .045), (*WRIST_R, .032)], n=4, k=.011)
    r.ball((.195, .019, 1.531), (.094, .093, .072), rot(0, 33), k=.018)
    r.ball((.254, -.006, 1.423), (.064, .057, .108), rot(4, -39), k=.015)
    r.ball((.265, .064, 1.440), (.060, .050, .091), rot(9, -35), k=.017)
    r.ball((.277, .046, 1.284), (.100, .055, .052), rot(4, -26), k=.015)
    # 手首まで一体で彫り、肘を曲げたときにも輪状の境目を作らない。
    r.ball((.094, .001, 1.221), (.045, .023, .037), rot(-9, -20, 30), k=.014)
    r.cone(WRIST_R, (.075, -.008, 1.211), .031, .027, k=.010)
    for j, length in enumerate((.060, .066, .058, .046)):
        x, y, z = .062+.010*j, -.014+.003*j, 1.228-.017*j
        r.chain([(x, y, z, .010), (x-.54*length, y-.019, z-.006-.003*j, .0097),
                 (x-length, y-.029, z-.026-.005*j, .007)], n=3, k=.003)
    r.chain([(.110, -.010, 1.233, .016), (.075, -.015, 1.250, .012),
             (.046, -.028, 1.252, .011), (.024, -.040, 1.239, .008)], n=3, k=.004)
    return [l, r]


def hemline(a):
    return .574+.017*np.sin(a)**2-.005*np.cos(4*a)+.004*np.cos(16*a)-.006*np.cos(a)


def pleats():
    # 腰から広がる16本の箱ひだ。膝まわりだけ断面の角を少し起こして前後のゆとりを作る。
    p = Surface('pleats', 'navy', 854, ['hips', 'skirt', 'thigh', 'shin', 'spine'])
    a = np.linspace(0, np.pi, 289)
    hem = hemline(a)
    profile = [
        (1.139, .110, .080, 0), (1.166, .130, .095, 0),
        (1.159, .170, .130, 0), (1.136, .174, .134, .02),
        (1.130, .172, .132, .12), (1.065, .207, .150, .30),
        (.988, .245, .166, .52), (.896, .275, .189, .66),
        (.782, .295, .204, .76), (.688, .312, .214, .93),
        (hem+.015, .335, .225, .98), (hem, .339, .227, 1.),
        (hem-.002, .334, .222, .90), (hem+.021, .318, .207, .44),
        (.756, .274, .182, .33), (.953, .235, .155, .23),
        (1.099, .155, .115, .10),
    ]
    loops = []
    for z, rx, ry, w in profile:
        k = ss(1.13, .86, z)
        # 面中央はなだらかに丸め、折り返す谷を狭くする。裾の厚みは裏地へつなげる。
        angle = a+.021*np.sin(4*a)*k+.028*np.sin(2*a)*np.sin(6*w)
        fold = np.cos(16*a)
        r = 1.+w*(.011*fold-.042*ss(-.44, -.98, fold)+.018*np.cos(6*a))
        r += .080*k*np.sin(2*a)**2
        x = r*rx*np.sin(angle)
        y = .017-r*ry*np.cos(angle)
        loops.append(np.column_stack((x, y, np.broadcast_to(z, x.shape))))
    m = len(loops)
    path = PchipInterpolator(np.arange(-1, m+2), [loops[-1], *loops, *loops[:2]])
    p.grid(path(np.arange(0, m, .14)), half=True, loop=True)
    return p


TOE = rot(0, 0, 26)
TOES = [(-.055, -.177, .021), (-.021, -.171, .0175), (.008, -.163, .016),
        (.034, -.151, .015), (.057, -.135, .014)]


def shin_x(z, side):
    knee, ankle = (S.KNEE[0], S.ANKLE[0]) if side == 'L' else (-KNEE_R[0], -ANKLE_R[0])
    return np.interp(z, [.14, .689, .99], [ankle, knee, .114])


def legs(side):
    # 脚、くるぶし、踵から足の甲までを同じ曲面でつなぐ。
    p = Solid('legs'+side, 'skin', 504, .0034, ['hips', 'thigh', 'shin', 'foot'],
              only=True if side == 'L' else 'R')
    line = [(.995, .017, .049), (.855, .007, .059), (.753, -.006, .057),
            (.689, -.015, .058), (.606, .000, .070), (.513, .025, .083),
            (.437, .036, .084), (.361, .039, .071), (.272, .037, .055),
            (.174, .036, .044), (.130, .032, .045), (.071, .023, .041)]
    p.chain([(shin_x(z, side), y, z, r) for z, y, r in line], n=3, k=.008)
    lean = -16 if side == 'L' else -3
    p.ball((shin_x(.471, side), .073, .471), (.083, .067, .142), rot(-9, lean), k=.023)
    p.ball((shin_x(.123, side)+.032, .042, .123), (.017, .022, .025), k=.013)
    origin = np.array([shin_x(.0, side), .034, .0])

    def at(x, y, z):
        return origin+TOE @ [x, y, z]

    p.ball(at(0, .004, .049), (.051, .062, .056), TOE, k=.018)
    p.ball(at(.003, -.025, .078), (.050, .064, .056), TOE @ rot(27), k=.026)
    p.ball(at(.003, -.072, .055), (.056, .089, .040), TOE @ rot(22), k=.024)
    p.ball(at(.0, -.118, .030), (.073, .056, .034), TOE @ rot(9, 0, 12), k=.016)
    for i, (x, y, r) in enumerate(TOES):
        p.ball(at(x, y, r*.78), (r, .036-.002*i, r*.94), TOE @ rot(5), k=.004)
    p.box(at(0, 0, -.10), (.24, .31, .100), round=.001, k=.002, cut=True)
    return p


# 顎の中心を少し右へ引き、角、耳、髪紐も顔と一緒に傾ける。
PIVOT = np.array([0., 0., 1.763])
LIFT = np.array([.002, 0., .019])
INCLINE = rot(-7, 7)


def head_space(P):
    return (P-PIVOT-LIFT)@INCLINE+PIVOT


class Headpiece(Solid):
    def __init__(self, part):
        super().__init__(part.name, part.mat, part.tris, part.voxel, bone='head', only=True)
        self.part = part

    def mesh(self, half=False):
        v, t = self.part.mesh(half=not self.part.only)
        if not self.part.only:
            # 傾ける前に左右を縫う。顔の正中線では法線を共有。
            flip = v[:, 0] > .00001
            other = np.arange(len(v))
            other[flip] = len(v)+np.arange(np.count_nonzero(flip))
            t = np.vstack((t, other[t[:, ::-1]]))
            v = np.vstack((v, v[flip]*[-1, 1, 1]))
        if self.name == 'face':
            v[:, 0] *= 1.-.13*ss(1.739, 1.662, v[:, 2])
        v = (v-PIVOT)@INCLINE.T+PIVOT+LIFT
        if self.name in ('face', 'cap'):
            # 距離場の等値面でほぼ一致する頂点を潰す。極小の三角形が
            # 残ると軽量化で耳の先や頬の輪郭に必要な頂点が失われる。
            v, ids = np.unique(v.round(4), axis=0, return_inverse=True)
            t = ids.ravel()[t]
            t = t[(np.diff(np.sort(t, axis=1), axis=1) != 0).all(axis=1)]
            # 溶接で一列に並んだ頂点を周囲の面になじませ、耳の稜線を保つ。
            src, dst = t.ravel(), t[:, [1, 2, 0]].ravel()
            count = np.bincount(src, minlength=len(v)).clip(min=1)
            ring = np.stack([np.bincount(src, w[dst], minlength=len(v)) for w in v.T], axis=1)
            v = .5*(v+ring/count[:, None])
        return v, t

    def material_weights(self, P, names):
        local = head_space(P)
        if not self.part.only:
            local[:, 0] = abs(local[:, 0])
        return self.part.material_weights(local, names)


def horns():
    # 正面は先の細い象牙色。横からは額から前へせり出し頭頂へ反る。
    p = Surface('horn', 'horn', 136, bone='head')
    p.rings([(1.992, .083, -.098, .001, .001), (1.945, .083, -.124, .009, .010),
             (1.886, .074, -.147, .015, .018), (1.836, .063, -.150, .021, .023),
             (1.814, .060, -.143, .019, .021), (1.803, .057, -.110, .013, .014)],
            sides=24)
    return p


def forelock():
    f = Strands('fringe', 220, only=True, bone='head')
    f.lock((-.008, .006, 1.943, .022, .017), (-.017, -.090, 1.914, .043, .022),
           (-.012, -.139, 1.854, .050, .026), (-.004, -.150, 1.795, .032, .019),
           (.004, -.145, 1.749, .001, .001), normal=(0, -1, .55))
    f.lock((.002, -.015, 1.940, .019, .013), (.030, -.100, 1.905, .029, .020),
           (.039, -.136, 1.844, .023, .020), (.030, -.146, 1.777, .001, .001),
           normal=(0, -1, .55))
    return f.individual([140, 86])


def ribbon():
    # 結い上げた髪の手前を横切る赤い組紐と、耳の上にほどける二本の端。
    p = S.Silk('ribbon', 238, bone='head')
    p.lock((0, .026, 1.960, .010, .009), (.057, .048, 1.969, .012, .008),
           (.096, .077, 1.979, .011, .008), (.116, .109, 1.950, .010, .007),
           (.093, .134, 1.918, .009, .007), (.016, .142, 1.949, .011, .007))
    p.lock((.009, .138, 1.953, .010, .007), (.090, .133, 1.927, .014, .008),
           (.156, .093, 1.908, .015, .008), (.181, .052, 1.887, .013, .007))
    p.lock((0, .033, 1.970, .008, .009), (0, .020, 1.960, .014, .012),
           (0, .031, 1.949, .010, .006), center=True)
    return p


def hairline():
    # 耳の上を巻いて結い目につながる束。横からも頭の丸みに沿って筋が通る。
    p = Strands('mane', 234, bone='head')
    p.lock((.033, .020, 1.928, .014, .011), (.093, .015, 1.901, .041, .021),
           (.135, .017, 1.834, .047, .022), (.138, .047, 1.793, .037, .020),
           (.153, .086, 1.770, .026, .014), (.179, .116, 1.793, .001, .001),
           normal=(1, .28, .16))
    p.lock((.022, .069, 1.947, .024, .019), (.086, .094, 1.891, .042, .022),
           (.116, .094, 1.810, .046, .025), (.123, .100, 1.744, .035, .021),
           (.154, .123, 1.698, .026, .017), (.200, .129, 1.714, .002, .002),
           normal=(1, .66, .30))
    return p.individual([112, 122])


def cascade():
    # 後頭部から左肩に流れる大きなS字。根元の厚みを3層に分け、背の中央を空ける。
    p = Strands('pony', 660, only=True, bones=['head', 'hair1', 'hair2'])
    p.lock((0, .105, 1.977, .042, .030), (.018, .159, 1.918, .083, .047),
           (.004, .172, 1.798, .105, .058), (.043, .178, 1.698, .097, .059),
           (.128, .164, 1.645, .068, .048), (.197, .143, 1.553, .044, .031),
           (.170, .135, 1.501, .002, .002))
    p.lock((.010, .112, 1.994, .022, .015), (.045, .190, 1.914, .043, .033),
           (.010, .230, 1.823, .061, .041), (.038, .231, 1.733, .048, .032),
           (.093, .216, 1.682, .031, .023), (.077, .204, 1.633, .002, .001))
    p.lock((-.008, .121, 1.991, .027, .019), (-.055, .176, 1.885, .055, .040),
           (-.043, .201, 1.777, .054, .038), (.010, .207, 1.673, .054, .039),
           (.113, .212, 1.633, .043, .031), (.185, .183, 1.590, .023, .016),
           (.231, .170, 1.613, .002, .001))
    p.lock((.037, .121, 1.937, .027, .019), (.092, .171, 1.807, .040, .029),
           (.132, .175, 1.735, .031, .025), (.209, .157, 1.688, .024, .018),
           (.256, .150, 1.618, .012, .010), (.233, .162, 1.584, .001, .002))
    p.lock((-.058, .175, 1.825, .021, .012), (-.056, .226, 1.727, .020, .016),
           (.004, .234, 1.637, .024, .016), (.084, .230, 1.616, .016, .011),
           (.160, .204, 1.636, .002, .002))
    # 頭頂から後頭部へ折り返す細い束で、結い目の丸みに沿ってつなぐ。
    p.lock((.022, .051, 1.970, .015, .013), (.014, .095, 2.015, .030, .019),
           (-.004, .164, 1.982, .039, .023), (-.020, .210, 1.906, .032, .021),
           (-.006, .251, 1.825, .019, .015), (.042, .255, 1.753, .001, .002),
           normal=(0, 1, .56))
    for curve, _, _ in p.curves:
        pos = curve[:, :3]
        pos += ss(1.63, 1.93, pos[:, 2])[:, None]*((pos-PIVOT)@INCLINE.T+PIVOT+LIFT-pos)
    return p.individual([132, 148, 146, 90, 88, 122])


def curls():
    # 耳の下から肩を回り込み、両脇にのぞく巻き毛。
    p = Strands('pony', 520, bones=['head', 'hair1', 'hair2'])
    p.lock((.060, .072, 1.839, .027, .023), (.121, .095, 1.712, .042, .030),
           (.195, .108, 1.644, .034, .026), (.263, .117, 1.587, .019, .016),
           (.301, .123, 1.623, .002, .002))
    p.lock((.113, .060, 1.742, .017, .016), (.177, .062, 1.668, .031, .025),
           (.264, .061, 1.630, .030, .026), (.317, .065, 1.562, .021, .017),
           (.325, .082, 1.503, .017, .012), (.369, .097, 1.539, .001, .001))
    p.lock((.230, .082, 1.637, .017, .013), (.283, .089, 1.556, .021, .014),
           (.326, .082, 1.492, .018, .014), (.378, .080, 1.454, .012, .009),
           (.351, .075, 1.406, .001, .001))
    p.lock((.113, .085, 1.692, .027, .019), (.157, .099, 1.556, .030, .019),
           (.197, .101, 1.462, .036, .021), (.181, .095, 1.371, .034, .020),
           (.168, .083, 1.304, .025, .017), (.195, .095, 1.255, .017, .013),
           (.225, .099, 1.268, .002, .001))
    p.lock((.161, .102, 1.602, .018, .012), (.201, .090, 1.508, .021, .015),
           (.206, .085, 1.420, .020, .013), (.195, .087, 1.349, .020, .011),
           (.219, .092, 1.309, .013, .009), (.244, .103, 1.330, .001, .002))
    return p.individual([104, 120, 98, 156, 88])


class Gauntlet(S.Plates):
    def tile(self, row, height, az, half):
        # 手の甲側は幅広の板を山形に重ね、結晶が生える最上段だけ先を絞る。
        az += (.14, -.29, -.11)[row]
        u = np.linspace(-1., 1., 13)[None, :]
        t = np.array([1., .92, .76, .43, .19, .08, 0.])[:, None]
        tip = abs(u+.065*np.sin(4*az))
        length = (.139, .141, .199)[row]+.010*np.cos(az*4+row)
        z = height+t*length-(.033+.016*t)*tip+.006*np.sin(3*az)
        a = az+.073*t+half*u*(1.16-(.12 if row < 2 else .63)*t**3)
        x, y, rx, ry = S.stone_section(z)
        lift = .023+.012*t-.020*tip**1.4-.024*ss(.20, .0, t)
        lift -= (.021 if row < 2 else .007)*ss(.89, 1., t)
        outer = np.stack((x+(rx+lift)*np.sin(a), y-(ry+lift)*np.cos(a), z), 2)
        self.grid(outer, half=True)
        # 四辺から芯へ折り込み、裏側を閉じる。
        v, faces = self.pieces[-1]
        idx = np.arange(len(v)).reshape(z.shape)
        rim = np.r_[idx[0, :-1], idx[:-1, -1], idx[-1, :0:-1], idx[:0:-1, 0]]
        cx, cy, rx, ry = S.stone_section(height+.060)
        pole = (cx+.63*rx*np.sin(az), cy-.63*ry*np.cos(az), height+.054)
        base = np.c_[rim, np.roll(rim, -1), np.full(len(rim), len(v))]
        self.pieces[-1] = np.vstack((v, pole)), np.vstack((faces, base))
        front = np.stack(np.broadcast_arrays(u, t), 2)
        self.uv.append(np.vstack((front.reshape(-1, 2), [1., 0.])))


class Finger(S.Talon):
    def material_weights(self, P, names):
        # 各節の軸をたどり、稜線に沿って石色を分ける。節の切れ目は斜めにずらす。
        d, i = self.tree.query(P, k=4)
        w = 1/(.0001+d)**3
        t = np.sum(i*w, 1)/w.sum(1)/18
        off = unit(P-self.tree.data[i[:, 0]])
        a = np.arctan2(off[:, 0], off[:, 1])
        edge = .60+.40*np.cos(5*a+.7*t)
        center = t+.095*np.cos(3*a+.6*t)
        joint = ss(.16, .052, abs(center-center.round()))*ss(3.84, 3.56, t)
        dark = np.minimum(1., .94*joint+.35*ss(.24, -.38, np.cos(5*a+.7*t))+.20*ss(2.6, 3.9, t))
        light = .56*ss(.5, .99, edge)*ss(.08, .4, abs(t-t.round()))
        shine = np.minimum(1.-dark, light)
        W = np.zeros((len(P), len(names)))
        W[:, names.index('stone')] = 1.-dark-shine
        W[:, names.index('darkstone')] = dark
        W[:, names.index('quartz')] = shine
        return W


def claw():
    # 手の甲から親指の付け根までを板で包む。爪先を手のひらへ向けて内に曲げる。
    palm = Surface('rock', 'darkstone', 108, S.ROCK_BONES, only=True)
    palm.rings([(z, *S.stone_section(z)) for z in (1.186, 1.112, 1.051, .936, .86, .81, .773)],
               sides=32, steps=3)
    plates = Gauntlet()
    plates.tris = 514
    thumb = Finger([
        (.294, .063, .994, .069), (.237, .027, .915, .061),
        (.206, .006, .846, .050), (.182, -.005, .786, .037),
        (.178, -.015, .720, .001),
    ], 146)
    fingers = []
    for j, (tip, end) in enumerate([(.302, .529), (.260, .568), (.221, .621), (.197, .672)]):
        off = j-1.5
        x = .340-.014*off-.003*off**2
        y = .105+.058*off
        z = .811+.006*off**2
        span = z-end
        fingers.append(Finger([
            (x-.004, y, z+.039, .041), (x+.024, y+.006, z-.21*span, .042),
            (x+.022-.007*j, y+.048-.005*j, z-.51*span, .037),
            (.50*(x+tip)+.021, y+.070-.011*j, z-.78*span, .028),
            (tip, y+.086-.017*j, end, .0012),
        ], 112))
    return [palm, plates, thumb, *fingers]


class Crystal(Surface):
    def __init__(self, tris, origin, axis, side, across, angle):
        super().__init__('amber', 'gold', tris, S.ROCK_BONES, only=True)
        self.origin = origin
        self.frame = np.stack((side, across, axis), axis=1)
        self.angle = angle

    def material_weights(self, P, names):
        # 五角柱の各面で映り込みを切り替え、稜に沿って細い光を引く。
        u, v, h = ((P-self.origin)@self.frame).T
        step = 2*np.pi/5
        a = (np.arctan2(v, u)-self.angle)/step
        face = self.angle+step*(np.floor(a)+.5)
        edge = abs(a-a.round())
        strength = .47+.30*np.cos(2*face-.4)+.15*np.sin(face+.4)+.11*np.sin(20*h+face)
        dark = .83*ss(.50, .03, strength)
        glint = .85*ss(.12, .01, edge)+.68*ss(.59, .95, strength)
        light = np.minimum(1., glint)
        shade = (1-light)*dark
        W = np.zeros((len(P), len(names)))
        W[:, names.index('ochre')] = shade
        W[:, names.index('gold')] = 1-light-shade
        W[:, names.index('gleam')] = light
        return W


def crystals():
    # 金晶の根は岩板の内側。広い面と狭い面をつけた五角断面で肘側に束ねる。
    crystals = [
        ((.254, .014, 1.047), (.194, -.020, 1.343), .047),
        ((.296, .024, 1.048), (.253, -.040, 1.297), .041),
        ((.337, .049, 1.080), (.302, .011, 1.336), .039),
        ((.344, .092, 1.032), (.331, .110, 1.284), .036),
        ((.285, .133, 1.038), (.256, .179, 1.324), .046),
        ((.232, .100, 1.038), (.166, .142, 1.298), .041),
        ((.371, .095, .965), (.388, .108, 1.133), .027),
        ((.370, .078, .801), (.425, .060, .964), .032),
        ((.343, .175, .827), (.370, .212, .993), .027),
        ((.285, .025, .847), (.279, -.026, .990), .020),
    ]
    angle = np.arange(5)*2*np.pi/5
    t_side = np.arange(6)[None, :, None]/6
    for i, (a, b, r) in enumerate(crystals):
        a, b = np.array(a), np.array(b)
        a[0] += S.arm_line(a[2])
        b[0] += S.arm_line(b[2])
        axis = unit(b-a)
        side = unit(np.cross(axis, [1., .25, 0]))
        across = np.cross(axis, side)
        p = Crystal(24 if i < 6 else 18, a, axis, side, across, .33*i)
        t = angle+.33*i
        section = np.outer(np.cos(t), side)+np.outer(np.sin(t), across)
        # 稜の間にも焼き付け用の頂点を置き、各面に均一な反射を作る。
        sides = (1-t_side)*section[:, None]+t_side*np.roll(section, -1, axis=0)[:, None]
        sides *= 1+.023*np.sin(np.pi*t_side)
        sides = sides.reshape(-1, 3)
        h = np.linspace(1., 0., 26)
        w = np.interp(h, [0., .19, .44, 1.], [.30, .84, .95, .035])
        p.grid(a+h[:, None, None]*(b-a)+sides[None, :]*r*w[:, None, None], caps=True)
        yield p


def parts():
    face, cap = S.face(), S.cap()
    face.tris, cap.tris = 504, 200
    mane = list(S.mane())
    for lock, count in zip(mane, (182, 136, 74, 72, 94, 148, 88)):
        lock.tris = count
    head = [Headpiece(p) for p in (face, horns(), cap, *forelock(), *mane, *hairline(), ribbon())]
    return [tunic(), *fittings(), pleats(), *arms(), legs('L'), legs('R'),
            *head, *cascade(), *curls(), *claw(), *crystals()]


def back_folds(x, z):
    # 肩山から背中心、腰の結びへ。外側のしわは脇から斜めに引かれる。
    arch = z-1.565+.54*x-.031*np.sin(20*x)
    taper = x-.018-.60*(z-1.359)-.016*np.sin(24*(z-1.363))
    seam = z-1.409-.54*x+.048*np.sin(17*x)
    return arch, taper, seam


def displace(part, P, N):
    if part != 'tunic':
        return S.displace(part, P, N)
    x, y, z = P.T
    back = ss(.037, .10, y)*ss(1.338, 1.401, z)*ss(1.626, 1.563, z)
    a, b, c = back_folds(x, z)
    drape = .014*ss(.098, .0, abs(x-.070))-.007*ss(.023, .0, x)
    drape -= .006*ss(.021, .002, abs(a))*ss(.01, .09, x)
    drape -= .007*ss(.032, .004, abs(b))+.006*ss(.026, .003, abs(c))*ss(.047, .104, x)
    strap = .007*band(z-1.348-.48*x*x, .020, .008)*ss(-.040, .045, y)
    return back*drape+strap


def gold(C, glint):
    C = mix(C, rgb(102, 56, 19), ss(.55, .05, glint))
    C = mix(C, rgb(252, 208, 106), ss(.4, .86, glint))
    return mix(C, rgb(255, 247, 199), ss(.78, .99, glint))


def top_color(P, N, C):
    x, y, z = P.T
    back = ss(.035, .085, y)
    front = ss(-.020, -.066, y)
    light = COL['silk']
    dark = COL['edge']
    # 襟から脇までの紫の切り替え。正面のVは上まで不透明な紫の布を重ねる。
    v = z-1.393-1.38*x
    edge = x-(.088+.62*(z-1.345))
    C = mix(C, light, .26+.20*N[:, 2])
    C = mix(C, dark, .42*ss(.10, .187, x)+.22*ss(.22, -.61, N[:, 2]))
    # 上の身頃にやわらかな光を入れ、濃紫の合わせをくっきり残す。
    lilac = rgb(154, 94, 172)
    C = mix(C, lilac, front*ss(-.002, .013, v)*(.18+.38*ss(.12, .0, x)))
    C = mix(C, dark, front*.6*ss(1.544, 1.638, z))
    C = mix(C, light, .43*front*band(v-.014, .0022))
    C = mix(C, dark, .36*front*band(v+.070, .011, .006)*ss(1.405, 1.480, z))
    C = mix(C, dark, .78*front*band(v, .006))
    C = mix(C, light, .50*front*ss(.08, .0, abs(v+.038))*ss(1.34, 1.43, z))
    # 小さな金の綾織の縁。折り目の光を一筋残す。
    line = front*ss(1.328, 1.350, z)*ss(1.515, 1.465, z)
    C = mix(C, dark, line*band(edge, .015))
    trim = gold(COL['gold'], .18+.34*ss(.010, .002, abs(edge-.003))+.24*np.cos(482*z+86*x))
    C = mix(C, trim, line*band(edge, .0077, .0014))
    stop = np.hypot(x-.084, (z-1.336)*.72)
    C = mix(C, dark, front*ss(.014, .009, stop))
    C = mix(C, gold(COL['gold'], .55+.31*np.cos(z*232)), front*ss(.010, .006, stop))
    # 背中心の縫い合わせ、肩甲骨を包む切り替えと横帯。
    a, b, c = back_folds(x, z)
    fold = back*ss(1.345, 1.385, z)*ss(1.630, 1.588, z)
    raised = ss(.092, .005, abs(x-.061))*ss(.180, .023, abs(z-1.524))
    C = mix(C, lilac, fold*(.31+.55*raised))
    for h, width, amount in [(a, .011, .35*ss(.008, .075, x)), (b, .012, .36),
                             (c, .008, .57*ss(.041, .096, x)), (x, .009, .72)]:
        C = mix(C, dark, amount*fold*ss(width*2, .001, abs(h)))
        C = mix(C, rgb(174, 97, 192), amount*.66*fold*ss(width*2, .0, abs(h-.017)))
    # 帯は結び目へ向けて細くし、身頃と別に見えるよう上下に影を落とす。
    sash = z-1.348-.48*x*x
    width = .018+.045*x
    C = mix(C, dark, (1-front)*band(sash, width+.004, .006))
    C = mix(C, COL['navy'], .86*(1-front)*band(sash, width-.004, .004))
    C = mix(C, lilac, .77*(1-front)*band(sash-.009, .003))
    C = mix(C, dark, .67*back*ss(.050, .004, np.hypot(x, z-1.34)))
    # 腰回りの布の張り。ウエストの帯を裾に重ねる。
    waist = ss(1.366, 1.319, z)*ss(1.168, 1.193, z)
    C = mix(C, rgb(147, 77, 156), waist*(.16+.38*ss(.16, .01, x)+.11*back))
    C = mix(C, dark, back*.45*waist*ss(.018, .002, x))
    for h in (z-1.297-.19*x, z-1.222-.32*x, z-1.234+.30*x):
        fade = waist*ss(.021, .146, x)
        C = mix(C, dark, .60*fade*ss(.018, .0, abs(h)))
        C = mix(C, light, .62*fade*ss(.026, .0, abs(h+.014)))
    C = mix(C, dark, .90*band(z-1.147, .032))
    C = mix(C, COL['navy'], .84*band(z-1.149, .020))
    C = mix(C, light, .42*band(z-1.162, .004))
    C = mix(C, dark, .77*band(z-1.625, .011))
    C = mix(C, light, .75*band(z-1.629, .003))
    return mix(C, COL['skin'], ss(1.635, 1.644, z))


def skirt_color(P, N, C):
    x, y, z = P.T
    aspect = np.interp(z, [.57, .69, .78, .90, .99, 1.06, 1.13], [1.49, 1.46, 1.45, 1.455, 1.47, 1.38, 1.30])
    angle = np.arctan2(x, (.017-y)*aspect)
    drop = np.interp(z, [.57, .69, .78, .90, .99, 1.06, 1.13], [1., .93, .76, .66, .52, .30, .12])
    a = angle-.021*np.sin(4*angle)*ss(1.13, .86, z)-.028*np.sin(2*angle)*np.sin(6*drop)
    pleat = ss(1.135, 1.092, z)
    w = np.cos(16*a)
    light = .77+.056*np.cos(a*2)+.026*np.cos(a*4)
    C = mix(C, COL['silk'], .29*pleat*ss(.22, .025, abs(z-light))*ss(-.9, .17, w))
    C = mix(C, COL['edge'], pleat*(.20*ss(.38, -.98, w)+.74*ss(-.65, -.99, w)))
    C = mix(C, rgb(134, 62, 167), .34*pleat*ss(.44, .03, abs(np.cos(8*a+.56))))
    depth = z-hemline(a)
    C = mix(C, COL['edge'], .67*ss(.012, .002, depth)+.51*ss(1.084, 1.143, z))
    C = mix(C, rgb(58, 19, 90), .85*ss(1.126, 1.142, z))
    C = mix(C, COL['silk'], .61*band(depth-.013, .002))
    facing = N[:, 0]*np.sin(a)-N[:, 1]*np.cos(a)
    return mix(C, rgb(29, 8, 54), .80*ss(-.08, -.70, facing)*ss(.002, .025, depth))


def warm_skin(C, N):
    # 反射光は淡い杏色、影は赤褐色。鏡映した腕の輪郭にも同じ縁光を返す。
    nx, ny, nz = N.T
    shade = .46*ss(.22, -.74, nz)+.33*ss(.45, .95, abs(nx))
    C = mix(C, rgb(147, 66, 52), shade)
    C = mix(C, rgb(255, 205, 165), .27*ss(.24, .94, abs(ny)+.33*nz))
    return mix(C, rgb(255, 184, 143), .40*ss(.86, .993, abs(nx)))


def limb_line(P, a, b):
    x, _, z = P.T
    dx, dz = b[0]-a[0], b[2]-a[2]
    length = np.hypot(dx, dz)
    return ((x-a[0])*dx+(z-a[2])*dz)/length, ((z-a[2])*dx-(x-a[0])*dz)/length


def arm_color(P, N, C, right):
    x, y, z = P.T
    C = warm_skin(C, N)
    elbow = S.R_ELBOW if right else S.ELBOW
    t, u = limb_line(P, S.SHOULDER, elbow)
    rear = ss(.023, .078, y)
    front = ss(.017, -.042, y)
    rim = ss(.017, .062, abs(y-.026))
    shade, light = rgb(141, 62, 50), rgb(255, 224, 194)
    # 上腕の向きに沿う丸いハイライトと肩から回り込む三角筋の影。
    cap = t-.083+.32*u+4.25*u*u
    C = mix(C, shade, (.38*ss(.022, .001, abs(cap))+.18*ss(.025, .003, abs(cap+.012)))*rim)
    C = mix(C, light, .65*ss(.026, .002, abs(cap+.035))*ss(.072, .008, abs(u-.018))*rim)
    C = mix(C, light, .71*ss(1., .24, np.hypot((t-.026)/.044, (u-.044)/.013))*rim)
    bicep = np.hypot((t-.158)/.099, (u+.014)/.058)
    C = mix(C, shade, .37*front*ss(.24, .02, abs(bicep-1.)))
    C = mix(C, light, .54*front*ss(.98, .05, np.hypot((t-.154)/.087, (u+.001)/.037)))
    # 後ろから見たときは上腕三頭筋の二つの山を肘の上で合流させる。
    split = u+.012-.20*(t-.142)-.016*np.sin(28*(t-.124))
    reach = ss(.091, .032, abs(t-.154))
    C = mix(C, shade, rear*reach*.49*ss(.022, .002, abs(split)))
    C = mix(C, light, rear*reach*.69*ss(.026, .004, abs(split-.025)))
    C = mix(C, light, rear*reach*.55*ss(.019, .003, abs(split+.031)))
    s, v = limb_line(P, elbow, WRIST_R if right else S.WRIST)
    fore = ss(-.012, .056, s)*ss(.23, .143, s)*ss(.071, .044, abs(v))*rim
    arc = v-(.020-.21*s+.007*np.sin(s*23))
    C = mix(C, shade, .32*fore*ss(.019, .002, abs(arc)))
    C = mix(C, light, .64*fore*ss(.022, .003, abs(arc-.023)))
    C = mix(C, shade, .25*ss(.035, .007, abs(t-.259))*ss(.01, .07, -u))
    if right:
        # 指の間に落ちる影。細い腱の上だけに光を残す。
        fingers = ss(.15, .084, x)*ss(1.29, 1.232, z)
        ridge = np.cos(362*(z-.57*x+.049*np.sin(14*x)))
        C = mix(C, shade, .22*fingers*ss(-.20, -.97, ridge))
        C = mix(C, light, .24*fingers*ss(.09, .97, ridge))
    else:
        C = mix(C, shade, .69*ss(1.279, 1.137, z))
    return C


def leg_color(P, N, C, side):
    x, y, z = P.T
    C = warm_skin(C, N)
    u = x-shin_x(z, side)
    calf = ss(.151, .312, z)*ss(.626, .473, z)
    back = ss(.040, .101, y)
    front = ss(.016, -.032, y)
    shade, light = rgb(145, 71, 53), rgb(255, 224, 192)
    h = z-.335-.55*u-4.3*u*u
    C = mix(C, shade, back*(.31*ss(.033, .002, abs(h))+.21*ss(.116, .017, abs(z-.32))))
    C = mix(C, light, back*.72*ss(1., .14, np.hypot((u+.023)/.061, (z-.462)/.130)))
    C = mix(C, shade, back*.28*calf*ss(.022, .003, abs(u-.019-.24*(z-.42))))
    C = mix(C, light, .42*calf*ss(.035, .005, abs(u-.047))*back)
    # 脛骨に沿う縦の反射と、踵に向かって細くなる腱。
    C = mix(C, light, .58*front*ss(.047, .004, abs(u+.006-.086*(z-.29)))*ss(.144, .30, z))
    C = mix(C, shade, .36*calf*ss(.024, .002, abs(u-.043))*front)
    C = mix(C, shade, .23*back*ss(.36, .24, z)*ss(.012, .002, abs(abs(u)-.022-.054*(z-.19))))
    C = mix(C, shade, .66*ss(.482, .588, z))
    C = mix(C, COL['edge'], ss(.566, .573, z))
    u, v, _ = ((P-[shin_x(0., side), .034, 0.])@TOE).T
    C = mix(C, rgb(166, 74, 56), .74*ss(.023, .002, z))
    ankle = ss(.181, .096, z)*ss(.024, .082, z)
    C = mix(C, shade, .56*ankle*ss(.022, .001, abs(v-.015+.021*np.cos(45*z)))*ss(.023, .046, abs(u)))
    for i, (a, b, r) in enumerate(TOES):
        nail = np.hypot((u-a)/(.65*r), (v-b+.016)/(.72*r))
        C = mix(C, rgb(171, 84, 67), ss(1.4, 1., nail)*ss(.0, .6, N[:, 2]))
        C = mix(C, rgb(255, 206, 178), ss(1., .45, nail)*ss(.0, .6, N[:, 2]))
        tendon = u+a*(.40+8.3*v)
        C = mix(C, shade, .26*ss(.014, .002, abs(tendon+.009))*ss(.071, .018, abs(v+.114)))
        C = mix(C, light, .58*ss(.010, .002, abs(tendon))*ss(.061, .011, abs(v+.109)))
    return C


def face_color(P, C):
    # 目尻を下げて上まぶたを平たく。角の間から眉、目にかけて琥珀色の影。
    q = head_space(P)
    side = np.sign(q[:, 0])
    q[:, 0] = abs(q[:, 0])
    x, y, z = q.T
    u = (x-.047)/.029
    eye = ss(-.052, -.092, y)*ss(1.722, 1.745, z)*ss(1.813, 1.792, z)*ss(.100, .082, x)
    uv = q.copy()
    uv[:, 0] -= eye*.001
    uv[:, 2] += eye*(.29*(z-1.757)+.004*u+.0028)
    # わずかに左右の口角の高さを変える。
    uv[:, 2] -= side*.0012*ss(.003, .022, x)*ss(.017, .008, abs(z-1.687))
    C = S.face_color(uv, C)
    C = mix(C, rgb(119, 51, 36), .25*eye*ss(1.742, 1.780, z))
    C = mix(C, rgb(210, 101, 76), .22*ss(-.076, -.115, y)*ss(.060, .012, abs(z-1.721)))
    C = mix(C, rgb(172, 83, 60), .26*ss(-.05, -.095, y)*ss(.008, .001, abs(z-1.686))*ss(.030, .017, x))
    # 瞳は上端をまぶたの下に隠し、下半分と小さな反射点にだけ光を集める。
    a = (x-.046)/.0152
    b = (z-1.759)/.015
    r = np.hypot(a, b)
    top = 1.7647-.0028*u-.0079*u**2
    bottom = 1.7478-.0025*u+.0072*u**2
    mask = eye*ss(.0011, -.0011, z-top)*ss(-.001, .001, z-bottom)*ss(1.07, .95, r)
    iris = mix(rgb(97, 48, 28), rgb(212, 146, 74), ss(.25, -.74, b))
    iris = mix(iris, rgb(65, 26, 22), ss(.69, 1., r))
    iris = mix(iris, rgb(56, 20, 15), ss(1.14, .8, np.hypot(a/.46, (b-.09)/.66)))
    iris = mix(iris, rgb(255, 211, 137), .74*ss(.18, .02, abs(r-.62))*ss(-.10, -.52, b))
    for dx, dy, rad in ((-.39, .09, .183), (.51, -.47, .105)):
        iris = mix(iris, rgb(255, 247, 222), ss(rad+.03, rad-.04, np.hypot(a*side-dx, b-dy)))
    C = mix(C, iris, mask)
    ink = eye*ss(1.04, .9, abs(u))*band(z-top-.0018, .0038+.0013*u, .0009)
    return mix(C, rgb(49, 15, 19), ink)


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'tunic':
        return top_color(P, N, C)
    if part == 'trim':
        return gold(C, .28+.53*N[:, 2]+.34*ss(.009, .0, x)+.35*np.sin(221*z))
    if part == 'knot':
        C = mix(C, COL['edge'], .73*ss(.38, -.72, N[:, 2])+.69*band(z-1.331, .004))
        h = x-.014+.53*(z-1.340)
        C = mix(C, rgb(175, 101, 196), .73*ss(.011, .001, abs(h))*ss(1.340, 1.326, z))
        return mix(C, rgb(201, 127, 214), .75*ss(.21, .89, N[:, 2]))
    if part == 'pleats':
        return skirt_color(P, N, C)
    if part.startswith('arm'):
        return arm_color(P, N, C, part == 'armR')
    if part.startswith('legs'):
        return leg_color(P, N, C, part[-1])
    if part == 'face':
        return face_color(P, C)
    if part == 'horn':
        q = head_space(P)
        u = (N@INCLINE)[:, 0]*np.sign(q[:, 0])
        z = q[:, 2]
        C = mix(C, rgb(119, 102, 105), .99*ss(1.927, 1.787, z)+.29*ss(.42, .86, u))
        C = mix(C, rgb(253, 243, 239), .65*ss(1.86, 1.94, z))
        C = mix(C, rgb(100, 78, 80), .84*ss(.35, .06, abs(u-.18))*ss(.041, .018, abs(z-1.939)))
        return mix(C, rgb(255, 251, 237), .76*ss(.21, .05, abs(u+.27))*ss(1.827, 1.95, z))
    if part == 'cap':
        u, v, h = head_space(P).T
        # 結い目の丸みに沿った長い毛筋。正面と背面で色の境目がつながる。
        a = np.arctan2(u, np.maximum(.015, h-1.928))
        flow = 11.5*a+.75*np.sin(3*a+4*v)+v*12
        scalp = np.arctan2(abs(u), .012-v)
        flow += ss(1.947, 1.888, h)*(21*scalp+.82*np.sin(7*scalp)+h*32)
        shadow = .27*ss(2.004, 1.956, h)+.53*ss(.04, 1., np.cos(flow))
        C = mix(C, COL['honey'], shadow)
        C = mix(C, COL['sheen'], .16*ss(.0, -.94, np.cos(flow*2+1.3)))
        return mix(C, COL['sheen'], .66*ss(.52, -.98, np.cos(flow))*(.42+.58*ss(1.940, 2.025, h)))
    if part in ('fringe', 'mane', 'pony'):
        local = head_space(P) if part != 'pony' else P
        n = N@INCLINE if part != 'pony' else N
        u, v, h = local.T
        C = mix(C, COL['honey'], .36*ss(.17, -.69, n[:, 2])+.23*ss(1.874, 1.68, h))
        C = mix(C, COL['sheen'], .26*ss(.18, .86, n[:, 2]))
        shine = 1.856+.008*np.sin(58*u+11*v)+.012*np.cos(111*u+v)
        C = mix(C, rgb(255, 229, 158), .59*ss(.024, .003, abs(h-shine))*ss(.012, -.109, v))
        if part == 'pony':
            # 背から見たとき、房が弧を描いて返るところだけに長い光を拾う。
            wave = h-1.792+.084*np.sin(13*u+1.)-.19*u
            C = mix(C, COL['sheen'], .22*ss(.038, .003, abs(wave))*ss(.2, .89, n[:, 1]))
        return C
    if part == 'ribbon':
        return mix(C, rgb(89, 18, 19), .63*ss(.08, -.74, N[:, 2]))
    if part in ('rock', 'talon', 'plates'):
        nx, ny, nz = N.T
        # 低い面は焦茶、稜の片側には石英色。割れ目と指の節を読みやすくする。
        q = noise(P*22)
        C = mix(C, rgb(46, 25, 21), .58*ss(.11, -.66, nz)+.13*q)
        C = mix(C, rgb(235, 196, 161), .42*ss(.26, .78, nz))
        C = mix(C, rgb(249, 213, 181), .33*ss(.044, .009, abs(nx-.2))*ss(.48, .92, abs(ny)))
        if part == 'plates':
            # 手首を一周する山形の継ぎ目。隣の板に落とす影と稜の反射を対にする。
            cx, cy, rx, ry = S.stone_section(z)
            az = np.arctan2((x-cx)/rx, (cy-y)/ry)
            for height, n, phase in ((.834, 5, .61), (.952, 6, -.29), (1.054, 7, .24)):
                a = (az-phase-.56*(z-height))*n/(2*np.pi)
                ridge = abs(a-a.round())
                h = z-height+.084*ridge-.006*np.sin(3*az)
                C = mix(C, rgb(58, 35, 28), .86*ss(.023, .004, abs(h)))
                C = mix(C, rgb(251, 218, 181), .42*ss(.018, .001, abs(h-.019)))
                face = ss(.002, .033, h)*ss(.149, .081, h)
                C = mix(C, COL['darkstone'], .63*face*ss(.29, .485, ridge))
                C = mix(C, COL['quartz'], .43*face*ss(.19, .035, ridge))
        return mix(C, rgb(47, 28, 24), .45*ss(.909, .580, z))
    if part == 'amber':
        C = mix(C, COL['ochre'], .37*ss(.23, -.40, N[:, 2]))
        return mix(C, COL['gleam'], .44*ss(1.24, 1.337, z))
    return S.paint(part, P, N, C, noise)


def detail(part, HP, HN, Scales, noise):
    if part in ('rock', 'plates', 'talon'):
        def stone(q):
            h = .0016*noise(q*29)+.00048*noise(q*83)
            return h, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .76)
        return stone
    if part in ('trim', 'knot', 'tunic', 'pleats'):
        def cloth(q):
            x, y, z = q.T
            h = np.zeros(len(q))
            if part == 'tunic':
                h = .003*band(z-1.15, .026, .007)+.002*band(z-1.348-.48*x*x, .017, .006)*ss(.02, .09, y)
            roughness = {'trim': .35, 'knot': .59, 'tunic': .71, 'pleats': .75}[part]
            return h, np.ones(len(q)), np.full(len(q), .50), np.full(len(q), roughness)
        return cloth
    return S.detail(part, HP, HN, Scales, noise)
