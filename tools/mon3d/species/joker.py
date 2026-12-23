"""ジョーカー。紫の法衣で浮かぶ仮面の死神。右肩に大鎌を担ぐ。"""
from functools import lru_cache

import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

from sculpt import Part, rot, smoothstep as ss, spline

NAME = 'joker'
MOTION = 'scythe'
CRISP = True
EXTRA = {'bound': 1.94, 'glow': .42, 'dim': .64}
SHADE = (.44, .38, .58)
PALETTE = {
    'skin': (53, 43, 100), 'dark': (30, 21, 63), 'light': (81, 68, 140),
    'red': (173, 13, 22), 'redd': (86, 4, 14),
    'gold': (250, 194, 92), 'goldd': (158, 98, 42),
    'face': (208, 170, 225), 'glove': (207, 208, 241),
    'gem': (216, 4, 12), 'black': (15, 12, 32),
    'steel': (169, 178, 214), 'pole': (37, 36, 55),
}
TEXEL = {'mask': 2.65, 'hood': .65, 'nose': 1.8, 'jewel': 1.55,
         'mantle': 1.18, 'collar': 1, 'coat': 1.07, 'blade': 1.15,
         'shaft': .85, 'arm': .78, 'glove': 1.2, 'fingers': 1.05}

# 左右の袖を、構えたときのひじを基準に仕立て、最後にバインド姿勢へ戻す。
SHOULDER = np.array([.304, .077, 1.438])
ELBOW = np.array([.449, -.083, 1.071])
GRIP = np.array([.559, -.119, 1.775])
RAKE = .727  # 肩の後ろへ流す量
SLOPE = .147  # 柄の傾き
PALM = np.array([.637, .059, .805])
ARM_R = rot(-12) @ rot(0, -9.2)
ARM_L = rot(-14) @ rot(0, -7.2)
FORE_R = ARM_R @ rot(-26)
FORE_L = ARM_L @ rot(-30)
TOOL = FORE_R @ rot(30)


def elbow(right):
    return SHOULDER + (ARM_R if right else ARM_L) @ (ELBOW - SHOULDER)


def rest(p, right):
    return ELBOW + (np.asarray(p) - elbow(right)) @ (FORE_R if right else FORE_L)


HAND_R = rest(GRIP, True)
HAND_L = rest(PALM, False)
FLIP = np.array([-1, 1, 1])
BONES = {
    'hips': (None, (0, .02, .82), (0, .02, .96)),
    'spine': ('hips', (0, .02, .96), (0, .02, 1.12)),
    'chest': ('spine', (0, .02, 1.12), (0, .02, 1.45)),
    'neck': ('chest', (0, .02, 1.45), (0, -.035, 1.595)),
    'head': ('neck', (0, -.035, 1.595), (0, -.048, 1.885)),
    'cape1': ('hips', (0, .04, .80), (0, .06, .46)),
    'cape2': ('cape1', (0, .06, .46), (0, .08, .10)),
    'clavL': ('chest', (.14, .02, 1.415), SHOULDER),
    'armL': ('clavL', SHOULDER, ELBOW),
    'foreL': ('armL', ELBOW, HAND_L),
    'handL': ('foreL', HAND_L, HAND_L + [0, .04, -.09]),
    'toolL': ('handL', HAND_L, HAND_L + [0, 0, 1.1]),
    'foreR': ('armR', ELBOW * FLIP, HAND_R * FLIP),
    'handR': ('foreR', HAND_R * FLIP, (HAND_R + [0, 0, .065]) * FLIP),
    'toolR': ('handR', HAND_R * FLIP, (HAND_R + np.array([-1., RAKE, -SLOPE]) * 1.17 @ TOOL) * FLIP),
}
BONE_R = {'hips': .27, 'spine': .24, 'chest': .3, 'neck': .12, 'head': .2,
          'cape1': .32, 'cape2': .36, 'clav': .14, 'arm': .17,
          'fore': .17, 'hand': .1, 'tool': .1}


class Loft(Part):
    """断面列をつないだ面。各頂点に布の裁ち位置や刃の研ぎ幅も持たせる。"""
    def __init__(self, name, tris, bone=None, only=False):
        super().__init__(name, voxel=.002, tris=tris, bone=bone, only=only)
        self.grids = []

    def add_grid(self, xyz, uv, reverse=False, loop=False, pitch=.006):
        self.grids.append((np.asarray(xyz), np.asarray(uv), reverse, loop, pitch))

    def mesh(self, half=False):
        vertices, faces, coords = [], [], []
        off = 0
        for xyz, uv, rev, loop, pitch in self.grids:
            # 長い辺だけ細分化して、焼き付け時のサンプリング密度を保つ。
            def samples(axis):
                d = np.linalg.norm(np.diff(xyz, axis=axis), axis=-1).max(axis=1 - axis)
                steps = np.r_[0, np.cumsum(np.maximum(1, np.ceil(d / pitch)))]
                return np.interp(np.arange(steps[-1] + 1), steps, np.arange(len(steps)))

            v, u = np.meshgrid(samples(0), samples(1), indexing='ij')
            if loop:
                v, u = v[:, :-1], u[:, :-1]

            def interp(g):
                return np.stack([map_coordinates(a, (v, u), order=1, mode='nearest')
                                 for a in g.astype(float).transpose(2, 0, 1)], axis=2).reshape(v.size, -1)

            vertices.append(interp(xyz))
            coords.append(interp(uv))
            ids = np.arange(v.size).reshape(v.shape) + off
            if loop:
                ids = np.c_[ids, ids[:, 0]]
            a, b = ids[:-1, :-1].ravel(), ids[:-1, 1:].ravel()
            c, d = ids[1:, 1:].ravel(), ids[1:, :-1].ravel()
            t = np.vstack([np.c_[a, b, c], np.c_[a, c, d]])
            faces.append(t[:, ::-1] if rev else t)
            off += v.size
        p = np.vstack(vertices)
        self.tree = cKDTree(p)
        self.uv = np.vstack(coords)
        # 断面が一点に集まる切っ先や小口では、面積ゼロの三角形を残さない。
        t = np.vstack(faces)
        a, b, c = p[t].transpose(1, 0, 2)
        t = t[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1.e-11]
        # 接する断面は、減面で縁が開かないように頂点を共有する。
        if self.name in ('mantle', 'collar', 'blade'):
            _, index, link = np.unique(p.round(7), axis=0, return_index=True, return_inverse=True)
            order = index.argsort()
            p, t = p[index[order]], order.argsort()[link.ravel()[t]]
        return p, t

    def at(self, p):
        d, i = self.tree.query(p, k=4)
        w = 1 / (d + .00002)
        return (np.einsum('ij,ijk->ik', w, self.uv[i]) / w.sum(1)[:, None]).T


def lining(panel, surface, uv, inset, reverse, loop=False, pitch=.006):
    """表からすその厚みを回り込んで裏へ。前合わせの縁も塞ぐ。"""
    inside = surface + inset
    xyz = np.concatenate([surface, inside[::-1]])
    st = np.concatenate([uv, uv[::-1] * [1, 1, -1]])
    panel.add_grid(xyz, st, reverse, loop, pitch)
    if not loop:
        panel.add_grid(np.stack([inside[:, 0], surface[:, 0]]),
                       np.stack([uv[:, 0], uv[:, 0]]), not reverse, pitch=pitch)


def coat():
    part = Loft('coat', 2050)
    part.bones = ['chest', 'spine', 'hips', 'cape1', 'cape2']
    # 高さ、横幅、奥行、中心、前合わせの半幅。すそは前が長く背中が短い。
    profile = np.array([
        [1.545, .275, .171, .005, .012],
        [1.428, .356, .201, .010, .048],
        [1.312, .365, .211, .018, .078],
        [1.176, .360, .216, .019, .108],
        [1.019, .383, .237, .023, .141],
        [.820, .428, .275, .043, .178],
        [.610, .500, .335, .055, .200],
        [.410, .568, .390, .062, .215],
        [.221, .636, .443, .071, .221],
        [.035, .703, .467, .082, .224],
    ])
    s = np.linspace(0, 1, 47)
    rings, coords, insets = [], [], []
    for h, rx, ry, cy, gap in profile:
        start = np.arcsin(gap / rx)
        a = start + s * (np.pi - start)
        t = (1.545 - h) / 1.510
        # 前は大きな面を残し、背中心には段々に落ちる V 字のひだ。
        back = ss(.3, .68, s)
        ripple = np.cos(6 * a + .5 * np.sin(2 * a)) * .014 + .008 * np.cos(14 * a)
        pleat = np.cos(12 * a + .54 * np.sin(4 * a)) * .75 + .25 * np.cos(24 * a)
        crease = np.cos((h - .64 * (1 - s)) * 39)
        fold = (ripple * (1 - back) + .036 * pleat * back) * (.3 + .7 * t)
        fold += .014 * back * crease * ss(.8, 1.13, h)
        lift = .299 * (1 - np.exp(-5 * s)) + .087 * back + back * .017 * np.cos(10 * a)
        lift += .029 * ss(.28, .48, s) * ss(.83, .54, s)
        z = h + lift * t ** 1.9 + .019 * ss(.26, 0, s) * t ** 3
        x = (rx + fold) * np.sin(a)
        y = cy - (ry + fold) * np.cos(a)
        x[0], x[-1] = gap, 0
        rings.append(np.c_[x, y, z])
        coords.append(np.c_[s, np.full_like(s, h - .035), np.ones_like(s)])
        insets.append(np.c_[-.018 * np.sin(a), .018 * np.cos(a), np.zeros_like(a)])
    lining(part, np.array(rings), np.array(coords), np.array(insets), True, pitch=.0068)
    return part


def mantle():
    p = Loft('mantle', 716, 'chest')
    # 肩先を鋭く張り出させ、正面は宝石の台座、背面は中央の一点へ畳む。
    top = np.array([
        (0, -.227, 1.619), (.086, -.222, 1.620), (.180, -.201, 1.621),
        (.276, -.184, 1.618), (.373, -.153, 1.617), (.441, -.106, 1.618),
        (.485, -.054, 1.621), (.492, .012, 1.623), (.468, .082, 1.622),
        (.403, .142, 1.617), (.291, .183, 1.622), (.171, .210, 1.628),
        (.081, .218, 1.630), (0, .221, 1.631)])
    bottom = np.array([
        (0, -.300, 1.374), (.097, -.294, 1.374), (.200, -.257, 1.420),
        (.269, -.223, 1.432), (.353, -.182, 1.469), (.411, -.127, 1.509),
        (.441, -.063, 1.536), (.448, .012, 1.549), (.429, .085, 1.539),
        (.363, .161, 1.506), (.268, .211, 1.468), (.158, .244, 1.425),
        (.084, .257, 1.389), (0, .262, 1.369)])
    # 鎖骨の前は一段低く、肩先は薄く反り返る。
    top[:, 2] += np.interp(np.arange(len(top)), [0, 2, 5, 7, 9, 13],
                           [-.034, -.015, .004, .026, .002, .002])
    bottom[:, 2] += np.interp(np.arange(len(top)), [0, 3, 7, 10, 13],
                              [.006, .004, .038, .018, .026])
    inner = top * [.36, .59, 1] + [0, 0, -.007]
    wall = bottom * [.90, .88, 1] + [0, 0, -.016]
    rows = [inner, top * [.98, .98, 1] + [0, 0, .008], top,
            .55 * top + .45 * bottom + [0, 0, -.009], bottom,
            wall, inner - [0, 0, .126], inner]
    uv = [np.c_[np.arange(len(top)), np.full(len(top), t), np.full(len(top), f)]
          for t, f in [(-1, 1), (-.055, 1), (0, 1), (.45, 1), (1, 1),
                       (1.08, -1), (.1, -1), (-1, -1)]]
    p.add_grid(rows, uv, True, pitch=.006)
    return p


def collar():
    p = Loft('collar', 326, 'chest', True)
    a = np.linspace(.77, 2 * np.pi - .77, 39)
    h = ss(.76, 2.44, np.minimum(a, 2 * np.pi - a))
    top = 1.712 + .105 * h
    base = 1.562 + .019 * h
    grid, uv = [], []
    for r, z, v, side in [(.147, base, 0, 1), (.171, base * .52 + top * .48, .48, 1),
                          (.202, top - .012, .94, 1), (.200, top, 1, 1),
                          (.172, top, 1, -1), (.164, top - .012, .93, -1),
                          (.128, base, 0, -1), (.147, base, 0, 1)]:
        grid.append(np.c_[r * np.sin(a), .006 - r * np.cos(a), z])
        uv.append(np.c_[a, np.full_like(a, v), np.full_like(a, side)])
    p.add_grid(grid, uv, pitch=.009)
    g = np.array(grid)
    for i in (0, -1):
        inside = [g[6, i], (g[5, i] + g[6, i]) * .5, g[5, i], g[4, i]]
        p.add_grid([g[:4, i], inside], [np.array(uv)[:4, i]] * 2, i == -1, pitch=.009)
    return p


def sleeve(right):
    p = Loft('cuffR' if right else 'cuffL', 660, 'fore', 'R' if right else True)
    a = np.linspace(0, 2 * np.pi, 33)
    x, y = np.sin(a), -np.cos(a)
    e = elbow(right)
    # 袖口を斜めに切る。右は柄を握る手を囲み、左は手の甲に沿って長く垂れる。
    if right:
        # 袖口の手前側を斜めに折り返し、外側に紅の裏をのぞかせる。
        edge = spline([(.566, -.301, 1.471), (.665, -.265, 1.232),
                       (.480, -.151, .966), (.695, -.018, 1.136),
                       (.776, .066, 1.299), (.637, .055, 1.568),
                       (.493, -.051, 1.624), (.446, -.212, 1.577),
                       (.566, -.301, 1.471)], 4)
        cross = np.c_[.345 * x, y, -.939 * x]
        along = np.array([.939, 0, .345])
    else:
        edge = np.c_[.623 + .159 * x - .093 * ss(.48, 1, y), .111 + .197 * y,
                     .802 + .090 * x + .009 * y - .234 * ss(.49, 1, y)]
        cross = np.c_[x, .797 * y, .604 * y]
        along = np.array([0, .604, -.797])
    rows, uv, inset = [], [], []
    for t, r in [(-.14, .073), (0, .116), (.19, .139), (.37, .126),
                 (.55, .137), (.77, .153), (1, .154)]:
        fold = .009 * np.cos(5 * a + t * 3) + .004 * np.cos(8 * a - t * 5)
        base = e + r * cross + min(t, 0) * .44 * along
        blend = max(t, 0)
        if right:
            base += [-.039, 0, .015]
        q = base + blend * (edge - base) + fold[:, None] * cross
        if right:
            q[:, 1] -= .052 * np.sin(np.pi * blend)
            q[:, 0] -= .021 * np.sin(np.pi * blend)
        rows.append(rest(q, right))
        inset.append(-.016 * cross @ (FORE_R if right else FORE_L))
        uv.append(np.c_[a, np.full_like(a, t), np.ones_like(a)])
    lining(p, np.array(rows), np.array(uv), np.array(inset), not right, loop=True, pitch=.007)
    return p


def arms():
    upper = Part('arm', voxel=.007, tris=484)
    upper.bones = ['clav', 'arm']
    upper.chain([(.213, .014, 1.435, .099), (.327, .041, 1.415, .125),
                 (.386, .006, 1.282, .128), (.426, -.052, 1.185, .124),
                 (*ELBOW, .114)], n=4, k=.021)
    for z, t in ((1.264, -21), (1.193, -38), (1.125, 18)):
        upper.ball((.401 + .42 * (1.25-z), .44 * (z-1.319), z), (.122, .120, .039),
                   rot(t, 22), k=.026)
    out = [upper]
    for right in (True, False):
        hand = Part('glove' if right else 'fingers', voxel=.0032,
                    tris=464 if right else 306, bone='hand', only='R' if right else True,
                    soft=.003)
        e = elbow(right)
        wrist = np.array([.552, -.113, 1.642] if right else [.624, .025, .853])

        def seg(a, b, ra, rb, k=.006):
            hand.cone(rest(a, right), rest(b, right), ra, rb, k=k, mat='glove')

        seg(e, wrist, .051, .043, .012)
        if right:
            seg(wrist - [0, .006, .064], wrist, .043, .058)
            seg(wrist, GRIP + [0, .025, -.048], .047, .064)
            seg(GRIP + [-.045, .034, -.020], GRIP + [.047, .010, -.021], .042, .042)
            # 四指を柄の上から手前へ巻き、親指は下から支える。
            for i, dx in enumerate((-.052, -.0175, .0175, .052)):
                q = GRIP + [dx, -RAKE * dx, .11 * dx - .006 * abs(i-1.4)]
                a, b, c, d = (q + v for v in ([0, .031, -.012], [.002, .019, .038],
                                                [-.011, -.031, .040], [-.012, -.037, -.010]))
                seg(a, b, .023, .022)
                seg(b, c, .022, .022)
                seg(c, d, .022, .018, .003)
            seg(GRIP + [.034, .01, -.057], GRIP + [-.010, -.015, -.047], .029, .022)
            seg(GRIP + [-.010, -.015, -.047], GRIP + [-.057, -.016, -.028], .022, .018)
        else:
            seg(wrist, PALM, .037, .041)
            for i in range(4):
                q = PALM + [.001, (i - 1.5) * .023, -.019]
                m = q + [.010, .002, -.050]
                tip = m + [-.014, -.016, -.046 + .010 * abs(i - 1.2)]
                seg(q, m, .014, .012)
                seg(m, tip, .012, .008)
            seg(PALM + [0, -.02, .018], PALM + [-.019, -.055, -.028], .019, .012)
        out.append(hand)
    return out


def head():
    hood = Part('hood', voxel=.005, tris=402, bone='head')
    hood.ball((0, -.018, 1.753), (.134, .137, .163), k=.009)
    hood.cone((0, -.008, 1.693), (0, .001, 1.499), .095, .090, k=.027)
    # 仮面は薄い卵形。額の星が片側なので正中線で反転させない。
    mask = Part('mask', voxel=.0025, tris=586, bone='head', only=True)
    mask.ball((0, -.108, 1.736), (.115, .096, .151), rot(-4), mat='face')
    nose = Part('nose', voxel=.0017, tris=126, bone='head', only=True)
    nose.ball((0, -.203, 1.674), (.019, .019, .019), mat='gem')
    jewel = Part('jewel', voxel=.002, tris=310, bone='chest', soft=.0016, only=True)
    jewel.ball((0, -.293, 1.503), (.066, .030, .065), mat='black')
    for t in (-42, 0, 42):
        v = np.array([np.cos(np.deg2rad(t)), 0, np.sin(np.deg2rad(t))])
        jewel.cone([0, -.297, 1.503] + v * .043, [0, -.301, 1.503] + v * (.082 if t == 0 else .095),
                   .023, .0015, k=.001, mat='black', mirror=True)
    jewel.ball((0, -.315, 1.503), (.053, .035, .054), k=.001, mat='gem')
    return [hood, mask, nose, jewel]


def on_tool(u, z, depth=0):
    """柄に沿った距離、高さ、刃の厚みを、右手の道具の座標に戻す。"""
    return HAND_R + (np.array([-u, RAKE * u + depth + .49 * (z + SLOPE * u), z]) @ TOOL)


def scythe():
    p = Loft('blade', 872, 'tool', 'R')

    def blade(back, edge, width, number):
        # 等間隔の断面ごとに峰・しのぎ・刃先を結んで、両面を研ぐ。
        rows, uv = [], []
        n = len(back) - 1
        if number == 0:
            # 大刃から鎌首を一続きにし、柄を挟んで下の半月刃まで延ばす。
            back = np.r_[back, [[1.281, -.045], [1.251, -.091], [1.250, -.185]]]
            edge = np.r_[edge, [[1.027, -.017], [1.093, -.065], [1.104, -.171]]]
        for i, (a, b) in enumerate(zip(back, edge)):
            t = i / n
            w = width * np.sin(t * np.pi / 2) ** .72
            if number == 2:
                w = width * np.sin(t * np.pi) ** .62
            # 先端は一頂点に収束させる。半月刃は左右とも尖る。
            if i == 0 or (number == 2 and i == n):
                b, w = a, 0.
            pts, tex = [], []
            for v, depth in ((0, 0), (.04, -.48), (.455, -1), (.96, -.15), (1, 0),
                             (.96, .15), (.455, 1), (.04, .48), (0, 0)):
                u, z = np.array(a) + (np.array(b) - a) * v
                pts.append(on_tool(u, z, w * depth))
                tex.append([t, v, number])
            rows.append(pts)
            uv.append(tex)
        # 刃先に極端に細長い面が集中しないように、刃ごとに断面の密度を変える。
        pitch = .028 if number == 0 else .018
        p.add_grid(rows, uv, number != 1, loop=True, pitch=pitch)
        if number != 2:
            cross = np.array(rows[-1])
            st = np.array(uv[-1])
            p.add_grid([cross[:5], cross[8:3:-1]], [st[:5], st[8:3:-1]],
                       number != 1, pitch=pitch)

    blade(spline([(.053, .394), (.276, .442), (.525, .438), (.784, .387),
                  (1.019, .292), (1.211, .161), (1.338, .003)], 3),
          spline([(.054, .392), (.230, .387), (.394, .349), (.568, .284),
                  (.706, .203), (.841, .100), (.935, -.006)], 3), .031, 0)
    blade(spline([(1.638, -.319), (1.579, -.232), (1.470, -.157), (1.334, -.122)], 3),
          spline([(1.636, -.320), (1.563, -.277), (1.458, -.252), (1.324, -.243)], 3), .016, 1)
    blade(spline([(1.029, -.277), (1.105, -.234), (1.136, -.169), (1.213, -.180),
                  (1.257, -.243), (1.405, -.284)], 2),
          spline([(1.028, -.280), (1.096, -.337), (1.174, -.371), (1.228, -.384),
                  (1.308, -.354), (1.405, -.287)], 2), .023, 2)
    shaft = Part('shaft', voxel=.0047, tris=506, bone='tool', only='R', soft=.001)

    def pole(t):
        return on_tool(t, -SLOPE * t)

    shaft.cone(pole(-.425), pole(1.343), .018, .020, k=.001, mat='pole')
    shaft.cone(pole(1.064), pole(1.272), .042, .042, k=.001, mat='pole')
    for t in (-.426, 1.060, 1.265, 1.327):
        r = .021 if t < 0 else .046 if t < 1.33 else .026
        shaft.cone(pole(t), pole(t + .017), r, r, k=.001, mat='pole')
    return [p, shaft]


@lru_cache(maxsize=1)
def tailoring():
    return {p.name: p for p in (coat(), mantle(), collar(), sleeve(True), sleeve(False), *scythe())}


def parts():
    return [*tailoring().values(), *arms(), *head()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def rgb(c):
    return np.array(PALETTE[c] if isinstance(c, str) else c) / 255.


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def stripe(x, center, width, aa=.002):
    return ss(width + aa, width - aa, np.abs(x - center))


def gild(c, w, light):
    gold = mix(rgb((177, 109, 36)), rgb((255, 226, 123)), light)
    return mix(c, gold, w)


def embroidery(s, h):
    # 二本の金線の間に、八弁の小紋と中心の菱をくり返す。
    u = ((s * 11 + .10) % 1 - .5) * .118
    v = h - .114
    a = np.arctan2(v, u)
    r = np.hypot(u, v)
    flower = stripe(r, .0225 + .006 * np.cos(8 * a), .0048, .003)
    leaf = ss(.9, .45, np.abs(np.sin(4 * a))) * stripe(r, .024, .010, .003)
    center = ss(.011, .005, np.abs(u) + np.abs(v))
    return np.maximum.reduce([flower, leaf, center, stripe(h, .066, .0058, .003),
                              stripe(h, .160, .0058, .003)])


def silk(P, s, h, side):
    x, y, z = P.T
    back = ss(.32, .66, s)
    # 大きな色面、ひだに細い照り返し。背中は肩から腰へ重なる斜めのしわ。
    belt = z - .36 * x - .22 * x ** 2
    fall = 34 * s + .74 * np.sin(h * 4.5 + s * 14)
    fold = np.cos(fall) + .28 * np.cos(2 * fall)
    chevron = np.cos(39 * belt + .66 * np.sin(19 * z))
    drape = np.cos(18 * belt) + .42 * np.cos(36 * belt)
    crossfold = ss(.41, .97, h)
    front = mix(rgb((40, 30, 78)), rgb((61, 52, 111)),
                (.82 + .21 * fold + .10 * np.cos(s * 78 + h * 3)) * ss(.26, .67, h))
    satin = np.cos(58 * s + 2.3 * np.sin(7 * s) - 3 * z)
    rear = mix(rgb((29, 23, 53)), rgb((81, 66, 140)),
               .40 + (1 - crossfold) * (.19 * fold + .13 * satin) + .19 * drape
               + .21 * chevron * crossfold)
    rear *= (.72 + .28 * ss(1.21, .35, h))[:, None]
    # 前立ての鋭い折り山と、腰から広がるひだの陰を色面で拾う。
    tuck = ss(1.22 + .65 * s, 1.245 + .65 * s, z) * ss(.37, .15, s)
    front = mix(front, rgb((34, 25, 68)), .72 * tuck)
    front = mix(front, rgb((28, 20, 60)), .49 * ss(.157, .179, s + .08 * (.81 - z))
                * ss(.226, .193, s) * ss(.49, .80, z))
    shine = ss(.89, .899, z - .13 * s) * ss(.024, .030, s - .64 * (z - .89))
    shine *= ss(.13, .120, s - .04 * (z - .89)) * ss(.901, .893, z - .90 * s)
    front = mix(front, rgb((92, 81, 153)), .58 * shine * ss(.2, .14, s))
    c = mix(front, rear, back)
    c = mix(c, rgb('dark'), .42 * ss(1.17, 1.40, z) + .50 * ss(.009, 0, s))
    c = gild(c, embroidery(s, h), .65 + .34 * np.cos(fall * 1.5))
    inner = mix(rgb((91, 4, 11)), rgb((188, 10, 24)), .54 + .37 * fold)
    inner *= (.28 + .72 * ss(1.046, .668, z + .24 * x))[:, None]
    inner = mix(inner, rgb((65, 5, 13)), .48 * ss(.690, .74, z + .18 * x))
    return mix(inner, c, ss(-.15, .12, side))


def porcelain(P):
    sx, y, z = P.T
    x = np.abs(sx)
    front = ss(-.109, -.147, y)
    c = mix(rgb((159, 126, 192)), rgb((211, 167, 224)), .38 * ss(.12, .035, x) + .7 * ss(1.67, 1.83, z))
    shine = ((x / .062) ** 4 + ((z - 1.843) / .027) ** 4)
    c = mix(c, rgb((255, 238, 252)), .73 * ss(1.5, .72, shine) * front)
    # 金色の弧と、その下の藍色の縦目。
    t = np.clip((x - .021) / .079, 0, 1)
    curve = 1.702 + .023 * t + .027 * np.sin(np.pi * t)
    thick = .010 * np.sin(np.pi * t) ** .7
    brow = stripe(z, curve, thick, .0017) * ss(.0, .045, t) * ss(1, .96, t)
    rim = stripe(z, curve, thick + .002, .0017) * ss(.0, .03, t) * ss(1, .97, t)
    c = mix(c, rgb((96, 54, 42)), rim * front)
    c = mix(c, mix(rgb((163, 91, 24)), rgb((232, 164, 51)), ss(-.010, .009, z - curve)), brow * front)
    eye = ((x - (.056 + .10 * (z - 1.691))) / .0056) ** 2 + ((z - 1.690) / .0215) ** 4
    c = mix(c, rgb((42, 33, 83)), ss(1.32, .62, eye) * front)
    # 両端だけを跳ね上げた笑み。中央にわずかに厚みをつける。
    u = np.clip(x / .090, 0, 1)
    smile = 1.631 + .051 * u ** 2.5
    lip = stripe(z, smile, .0033 + .0015 * ss(.55, .13, u), .0018) * ss(.092, .086, x)
    c = mix(c, rgb((92, 61, 123)), .49 * stripe(z, smile - .005, .008, .004) * ss(.079, .03, x) * front)
    c = mix(c, rgb((36, 18, 55)), lip * front)
    # 一つだけの四芒星
    star = (np.abs((sx - .066) / .014) ** .66 + np.abs((z - 1.786) / .023) ** .66)
    return mix(c, rgb((88, 68, 156)), ss(1.1, .81, star) * front)


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part in tailoring() and part != 'shaft':
        u, v, f = tailoring()[part].at(P)
    if part == 'coat':
        return silk(P, u, v, f)
    if part in ('cuffR', 'cuffL'):
        gloss = .32 + .21 * np.cos(5 * u + 3 * v) + .13 * np.cos(8 * u - v * 5)
        c = mix(rgb((32, 23, 63)), rgb((73, 61, 132)), gloss)
        c = gild(c, np.maximum(stripe(v, .819, .014, .007), stripe(v, .919, .014, .007)),
                 .74 + .24 * np.cos(6 * u))
        red = mix(rgb('redd'), rgb('red'), .40 + .25 * np.cos(5 * u))
        return mix(c, red, ss(.24, .52, v) * ss(.10, -.24, f))
    if part == 'arm':
        return mix(rgb((29, 21, 60)), rgb((60, 49, 106)), .48 + .30 * np.sin(28 * z + 22 * y + 36 * x))
    if part in ('glove', 'fingers'):
        white = mix(rgb((153, 153, 197)), rgb('glove'), .54 + .38 * N[:, 2] - .14 * N[:, 1])
        if part == 'glove':
            height = ((P - HAND_R) @ FORE_R.T)[:, 2]
            return mix(rgb((50, 39, 92)), white, ss(-.251, -.237, height))
        return white
    if part == 'mantle':
        band = np.interp(u, np.arange(14), [.81, .86, .41, .98, .91, .65, .89, .59, .8, .65, .96, .60, .69, .97])
        c = mix(rgb((151, 91, 42)), rgb((255, 219, 132)), band)
        c = mix(c, rgb((255, 240, 174)), .53 * ss(.78, .97, band))
        c = mix(c, rgb((252, 190, 93)), .32 * ss(1.38, .84, u))
        for line in (.305, .702):
            q = v - line - .032 * np.cos(u * .82)
            c = mix(c, rgb((156, 93, 34)), stripe(q, 0, .015, .011))
            c = mix(c, rgb((255, 251, 199)), stripe(q, .036, .012, .012))
        c = mix(c, rgb((255, 251, 213)), ss(.060, -.084, v))
        return mix(rgb((131, 79, 42)), c, ss(-.6, .34, f))
    if part == 'collar':
        c = mix(rgb((144, 98, 36)), rgb((234, 181, 82)), .55 + .24 * np.cos(u * 6))
        c = mix(rgb((116, 74, 46)), c, ss(-.9, .6, f))
        return mix(c, rgb((255, 237, 165)), ss(.932, .993, v) + stripe(v, .27, .025, .014))
    if part == 'hood':
        return mix(rgb((26, 17, 53)), rgb((71, 50, 113)), ss(1.60, 1.92, z))
    if part == 'mask':
        return porcelain(P)
    if part in ('nose', 'jewel'):
        center, r = (1.674, .019) if part == 'nose' else (1.503, .054)
        a, b = x / r, (z - center) / r
        c = mix(rgb((100, 0, 9)), rgb((229, 6, 15)), ss(-.62, .16, b + .09 * a))
        c = mix(c, rgb((255, 221, 235)), ss(.26, .13, np.hypot(a + .26, b - .39)))
        return mix(rgb((16, 11, 29)), c, ss(.19, .6, C[:, 0]))
    if part == 'blade':
        c = mix(rgb((124, 133, 175)), rgb((199, 206, 236)), .30 + .60 * (1 - u))
        c = mix(c, rgb((220, 228, 255)), ss(.452, .480, v))
        c = mix(c, rgb((250, 250, 255)), stripe(v, .466, .014, .012) + ss(.95, 1., v))
        # 弧の中央に冷たい反射光。
        c += np.exp(-(x / .035) ** 2)[:, None] * [.124, .127, .10]
        collar = mix(rgb((91, 98, 141)), rgb((171, 181, 216)), .38 + .32 * np.cos(v * 5.2 + 3.4 * u))
        return mix(c, collar, ss(.96, 1.02, u) * (f < .5))
    if part == 'shaft':
        # 黒鉄の柄と、面を取った二重の留め輪。回転しても長手方向に筋が通る。
        q = (P - HAND_R) @ TOOL.T
        axis = np.array([-1., RAKE, -SLOPE])
        t = q @ axis / (axis @ axis)
        radial = q - t[:, None] * axis
        theta = np.arctan2(radial[:, 2], radial[:, 1] + RAKE * radial[:, 0])
        bevel = .48 + .28 * np.cos(7 * theta + 3 * t) + .13 * np.cos(14 * theta)
        pole = mix(rgb((20, 18, 32)), rgb((64, 65, 91)), .34 + .30 * N[:, 2])
        clamp = mix(rgb((37, 35, 56)), rgb((115, 121, 154)), bevel)
        c = mix(pole, clamp, ss(1.019, 1.045, t) * ss(1.31, 1.30, t))
        ring = np.maximum(stripe(t, 1.061, .007), stripe(t, 1.269, .007))
        c = mix(c, rgb((21, 20, 37)), ring)
        return mix(c, rgb((144, 149, 181)), ss(1.310, 1.332, t))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'jewel': .23, 'nose': .24, 'mask': .45, 'mantle': .39, 'collar': .37,
             'blade': .33, 'shaft': .44}.get(part, .78)

    def surface(q):
        z = np.zeros(len(q))
        return z, z + 1, z + .5, z + rough
    return surface
