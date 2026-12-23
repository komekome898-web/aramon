"""岩窟番長ゴウラ。砂岩の体、長い学ランと学帽、背を覆う黒髪、木の下駄。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from sculpt import Part, rot, smoothstep as ss
from rock import MOTION, BONE_R as BASE_R, stone, face, displace as grain

NAME = 'rock_ssr'
CRISP = True
EXTRA = {'glow': .49, 'dim': .48, 'bound': 1.6}
SHADE = (.40, .37, .46)
PALETTE = {
    'skin': (143, 129, 99), 'sand': (183, 165, 125), 'edge': (222, 205, 161),
    'dark': (68, 59, 45), 'core': (39, 33, 26), 'ink': (20, 16, 15),
    'navy': (39, 44, 81), 'blue': (68, 74, 124), 'deep': (15, 16, 36),
    'purple': (118, 29, 111), 'plum': (48, 10, 47), 'black': (11, 10, 17),
    'hair': (12, 14, 18), 'glint': (49, 53, 56), 'gold': (230, 169, 34),
    'belt': (42, 35, 32), 'wood': (84, 61, 26), 'white': (204, 193, 167),
}
TEXEL = {'head': 2.9, 'jaw': 2.2, 'cap': 1.6, 'visor': 1.6, 'chest': 1.45,
         'neck': 1.1, 'belt': 1.35, 'buttons': 1.5, 'fist': 1.25, 'forearm': 1.12,
         'feet': 1.1, 'coat': .86, 'lining': .68, 'mane': 1., 'underhair': .45, 'elbow': .85}
# 構えた状態で肩から拳までがゆるいハの字になるように肘を内側に寄せる。
BONES = {
    'hips':   (None, (0, .02, 1.045), (0, .02, 1.165)),
    'spine':  ('hips', (0, .02, 1.165), (0, .02, 1.39)),
    'chest':  ('spine', (0, .02, 1.39), (0, .02, 1.73)),
    'neck':   ('chest', (0, .01, 1.73), (0, -.015, 1.81)),
    'head':   ('neck', (0, -.015, 1.81), (0, -.03, 1.99)),
    'jaw':    ('head', (0, -.063, 1.851), (0, -.135, 1.786)),
    'thighL': ('hips', (.136, .02, 1.058), (.19, -.043, .68)),
    'shinL':  ('thighL', (.19, -.043, .68), (.246, .03, .19)),
    'footL':  ('shinL', (.246, .03, .19), (.332, -.198, .082)),
    'clavL':  ('chest', (.125, .02, 1.664), (.28, .02, 1.665)),
    'armL':   ('clavL', (.28, .02, 1.665), (.305, .034, 1.34)),
    'foreL':  ('armL', (.305, .034, 1.34), (.346, -.008, 1.104)),
    'handL':  ('foreL', (.346, -.008, 1.104), (.343, -.043, .908)),
    'cape1':  ('chest', (0, .22, 1.36), (0, .30, .86)),
    'cape2':  ('cape1', (0, .30, .86), (0, .40, .32)),
    'skirtL': ('hips', (.247, .05, 1.22), (.526, .12, .36)),
    'hair1':  ('chest', (0, .244, 1.73), (0, .34, 1.38)),
    'hair2':  ('hair1', (0, .34, 1.38), (0, .427, .96)),
}
BONE_R = {**BASE_R, 'clav': .13, 'arm': .117, 'chest': .205, 'spine': .18,
          'thigh': .115, 'shin': .12, 'head': .128, 'neck': .1, 'skirt': .255,
          'cape1': .23, 'cape2': .24, 'hair1': .29, 'hair2': .29}


class Loft(Part):
    """断面から面を張る。断面ごとの布の表裏や毛束に沿う明暗も一緒に補間。"""
    def __init__(self, name, bones, tris, mat='skin', accent=None, step=.006):
        super().__init__(name, bone=bones if isinstance(bones, str) else None,
                         voxel=.00025, tris=tris)
        self.bones = bones
        self.mat, self.accent, self.step = mat, accent, step
        self.pieces = []

    def loft(self, rings, half=False, smooth=False, colour=None, folded=False):
        p = np.array(rings, float)
        if colour is not None:
            p = np.dstack((p, np.broadcast_to(colour, p.shape[:2])))
        # 形を決めた各断面は必ず通す。彫刻・焼き付け用に長い辺だけ細かく分ける。
        length = np.linalg.norm(np.diff(p[:, :, :3], axis=0), axis=2).max(axis=1)
        t = np.r_[0., np.cumsum(length)]
        def steps(d):
            n = max(1, int(np.ceil(d / self.step)))
            return np.arange(n) / n
        if smooth:
            s = np.hstack([t[i]+steps(d)*d for i, d in enumerate(length)] + [t[-1:]])
            p = PchipInterpolator(t, p)(s)
        else:
            s = np.hstack([steps(d)+i for i, d in enumerate(length)] + [[len(length)]])
            i = np.minimum(s.astype(int), len(p)-2)
            p = p[i] + (p[i+1] - p[i]) * (s-i)[:, None, None]
        cols = []
        m = p.shape[1]//2
        for i in range(p.shape[1] - int(half)):
            a, b = p[:, i], p[:, (i+1) % p.shape[1]]
            length = np.linalg.norm(b[:, :3]-a[:, :3], axis=1).max()
            if folded:
                # 表と裏の刻みをそろえ、端の断面を帯状にふさぐ。
                length = max(length, np.linalg.norm(p[:, -1-i, :3] -
                             p[:, (-2-i) % (2*m), :3], axis=1).max()) if i % m != m-1 else 0.
            u = steps(length)
            cols.append(a[:, None] + u[None, :, None] * (b-a)[:, None])
        if half:
            cols.append(p[:, -1:])
        grid = np.concatenate(cols, axis=1)
        v = grid.reshape(-1, p.shape[-1])
        ids = np.arange(len(v)).reshape(grid.shape[:2])
        nxt = np.roll(ids, -1, axis=1)
        if half:
            ids, nxt = ids[:, :-1], nxt[:, :-1]
        a, b, c, d = ids[:-1].ravel(), nxt[:-1].ravel(), nxt[1:].ravel(), ids[1:].ravel()
        f = [np.c_[a, b, c], np.c_[a, c, d]]
        for end in (0, -1):
            if np.max(grid[end, :, 0]) < 1.e-7:
                continue
            if folded:
                left, right = np.split(ids[end], 2)
                right = right[::-1]
                cap = np.vstack([np.c_[left[:-1], left[1:], right[1:]],
                                 np.c_[left[:-1], right[1:], right[:-1]]])
                f.append(cap if end else cap[:, ::-1])
                continue
            centre = grid[end].mean(axis=0)
            if half:
                centre[0] = 0.
            cap = np.c_[ids[end], nxt[end], np.full(ids.shape[1], len(v))]
            f.append(cap if end else cap[:, ::-1])
            v = np.vstack([v, centre])
        f = np.vstack(f)
        a, b, c = v[f, :3].transpose(1, 0, 2)
        if np.einsum('ij,ij->', a, np.cross(b, c)) < 0:
            f = f[:, ::-1]
        self.pieces.append((v, f))

    def stack(self, rows, half=False, n=14, smooth=False, shape=None):
        # 高さ、中心x、中心y、横と奥行の半径、外側へ上がる量。
        if shape is None:
            a = np.arange(n//2+1 if half else n)*2*np.pi/n
            shape = np.c_[np.sin(a), -np.cos(a)].round(7)
        self.loft([[(x+w*u, y+d*v, z+(tilt[0] if tilt else 0)*u) for u, v in shape]
                   for z, x, y, w, d, *tilt in rows], half, smooth)

    def mesh(self, half=False):
        v, f, start = [], [], 0
        for verts, faces in self.pieces:
            v.append(verts)
            f.append(faces + start)
            start += len(verts)
        v = np.vstack(v)
        if self.accent:
            self.tree = cKDTree(v[:, :3])
            self.values = v[:, 3]
        return v[:, :3].copy(), np.vstack(f)

    def material_weights(self, P, names):
        W = np.zeros((len(P), len(names)))
        W[:, names.index(self.mat)] = 1
        if self.accent:
            d, i = self.tree.query(P, k=3)
            w = 1 / (d+.00001)
            k = (w * self.values[i]).sum(1) / w.sum(1)
            W[:, names.index(self.mat)] -= k
            W[:, names.index(self.accent)] = k
        return W


def solid(name, bones, tris, voxel):
    p = Part(name, voxel=voxel, tris=tris, soft=.0015)
    if isinstance(bones, str):
        p.bone = bones
    else:
        p.bones = bones
    return p


# 胸の切り口。中央で一段盛り上がる胸板、斜めの肋、縦に積んだ腹石。
TRUNK = ['hips', 'spine', 'chest']
PLATES = [
    (-.217, .17, [(.004, 1.706), (.047, 1.735), (.129, 1.744), (.178, 1.702),
                 (.19, 1.615), (.134, 1.585), (.026, 1.608), (.006, 1.631)]),
    (-.204, .20, [(.004, 1.587), (.022, 1.602), (.133, 1.579), (.152, 1.562),
                 (.118, 1.529), (.021, 1.551), (.005, 1.56)]),
    (-.194, .15, [(.003, 1.54), (.029, 1.545), (.098, 1.526), (.119, 1.489),
                 (.092, 1.467), (.009, 1.478)]),
    (-.191, .14, [(.006, 1.47), (.085, 1.46), (.097, 1.443), (.083, 1.398),
                 (.006, 1.405)]),
    (-.186, .13, [(.004, 1.398), (.072, 1.393), (.086, 1.382), (.079, 1.331),
                 (.007, 1.326)]),
]


def torso():
    chest = solid('chest', TRUNK, 784, .0042)
    stone(chest, [(.016, -.167, 1.295), (.145, -.128, 1.30), (.207, -.043, 1.34),
                  (.227, .07, 1.64), (.174, .092, 1.73), (.06, .113, 1.745),
                  (.155, .089, 1.31), (.204, -.082, 1.668), (.13, -.111, 1.73),
                  (.019, -.177, 1.692), (.126, -.14, 1.566), (.026, -.17, 1.495)],
          'dark', center=True)
    for y, dx, outline in PLATES:
        centre = np.mean(outline, axis=0)
        border = [(x, z) for x, z in centre + (outline-centre) * [1.115, 1.29]]
        stone(chest, face(y, outline, dx) + face(y+.024, border, dx)
              + face(-.103, outline, .12))
    for z, x in [(1.557, .136), (1.502, .105), (1.449, .093), (1.4, .084)]:
        edge = [(x, z-.023), (x+.026, z+.005), (.212, z+.037), (.217, z-.008),
                (x+.019, z-.065)]
        stone(chest, face(-.22, edge, .52) + face(-.063, edge))
    neck = solid('neck', ['chest', 'neck'], 130, .0048)
    neck.cone((0, 0, 1.699), (0, -.012, 1.824), .112, .076, k=.02)
    neck.chain([(.155, .004, 1.695, .049), (.084, -.042, 1.746, .035),
                (.078, -.028, 1.835, .025)], k=.021, mirror=True)
    neck.cone((.039, -.141, 1.709), (.078, -.057, 1.813), .023, .021, k=.014, mirror=True)
    return [chest, neck]


def head():
    h = solid('head', 'head', 560, .0018)
    # 顎の左右は頬骨の下から直線的に落とし、目の面だけを一段下げる。
    stone(h, [(.038, -.144, 1.787), (.06, -.141, 1.799), (.074, -.119, 1.816),
              (.076, -.127, 1.862), (.083, -.103, 1.888), (.081, -.106, 1.95),
              (.046, -.139, 1.951), (.040, -.147, 1.875), (.044, -.156, 1.838),
              (.03, -.153, 1.815), (.075, -.027, 1.812), (.09, -.001, 1.881),
              (.076, .035, 1.925), (.046, .062, 1.873), (.048, .03, 1.825)],
          center=True)
    stone(h, [(.013, -.16, 1.891), (.014, -.159, 1.908), (.065, -.142, 1.914),
              (.078, -.121, 1.898), (.059, -.147, 1.897), (.035, -.114, 1.912),
              (.04, -.12, 1.884)], center=True)
    h.ball((.04, -.149, 1.882), (.029, .011, .012), rot(-5, -9, 9),
           k=.003, cut=True, mat='dark', mirror=True)
    # 鼻筋から鼻先へ。鼻翼を低く押さえる。
    stone(h, [(.010, -.155, 1.901), (.013, -.171, 1.855), (.01, -.181, 1.846),
              (.005, -.173, 1.839), (.015, -.14, 1.831), (.013, -.129, 1.884)],
          center=True)
    h.ball((.012, -.156, 1.844), (.009, .012, .006), k=.003, mirror=True)
    h.ball((.082, -.055, 1.864), (.014, .025, .027), rot(0, 18, 8), k=.005, mirror=True)
    h.ball((.092, -.066, 1.869), (.008, .016, .016), rot(0, 18, 8),
           k=.003, mat='dark', cut=True, mirror=True)
    mouth = [(0, 1.82), (.019, 1.818), (.034, 1.806), (.044, 1.766)]
    stone(h, face(-.18, mouth) + face(-.123, mouth), 'core', center=True, cut=True)
    jaw = solid('jaw', 'jaw', 116, .0019)
    stone(jaw, [(.015, -.157, 1.82), (.031, -.149, 1.81), (.041, -.147, 1.785),
                (.031, -.156, 1.781), (.023, -.149, 1.769), (.047, -.132, 1.794),
                (.041, -.09, 1.783), (.028, -.097, 1.818)], center=True)
    # 帽子は帯の上で一度しぼり、前後に偏平なしわを残す。
    cap = Loft('cap', 'head', 304, 'navy', step=.0025)
    cap.stack([(1.899, 0, -.036, .094, .128), (1.938, 0, -.037, .094, .13),
               (1.948, 0, -.037, .103, .133), (1.96, 0, -.037, .098, .131),
               (1.978, 0, -.034, .102, .131), (1.985, 0, -.034, .097, .128),
               (1.998, 0, -.032, .098, .126), (2.01, 0, -.026, .08, .107),
               (2.023, 0, -.025, .036, .055), (2.026, 0, -.025, .009, .011)],
              half=True, n=24, smooth=True)
    visor = Loft('visor', 'head', 118, 'black', step=.0025)
    bill = []
    for t in np.linspace(0, 1, 11):
        x, z = .085*t, 1.916-.018*t**2.4
        y = -.208 + .033*t*t + .069*t**5
        bill.append([(x, -.081, z-.004), (x, y+.004, z-.003),
                     (x, y, z+.002), (x, y+.014, z+.007), (x, -.081, z+.011)])
    visor.loft(bill)
    badge = solid('badge', 'head', 88, .00137)
    badge.ball((0, -.169, 1.96), (.0115, .0075, .013), k=.002, mat='gold')
    badge.ball((0, .095, 1.931), (.009, .007, .01), k=.002, mat='gold')
    return [h, jaw, cap, visor, badge]


# (高さ, 前端x, 前端y, 半幅, 脇y, 背中心y)。下へ行くほど脇の布を後ろに送る。
COAT = np.array([
    (1.777, .146, -.128, .281, .012, .135),
    (1.748, .145, -.212, .279, .012, .168),
    (1.620, .17, -.218, .264, .015, .202),
    (1.491, .174, -.195, .236, .018, .204),
    (1.354, .190, -.18, .244, .023, .203),
    (1.280, .206, -.165, .258, .037, .218),
    (1.152, .252, -.146, .303, .057, .232),
    (1.020, .295, -.123, .358, .082, .253),
    (.868, .37, -.126, .453, .038, .286),
    (.654, .472, -.121, .578, .035, .33),
    (.489, .528, -.103, .661, .049, .365),
    (.318, .55, -.082, .691, .066, .388),
])
BUTTONS = [(1.722, .177, -.212), (1.588, .192, -.211),
           (1.469, .198, -.184), (1.355, .211, -.168), (1.24, .243, -.152)]
COAT_BONES = TRUNK + ['skirt', 'cape1', 'cape2']


def lining():
    # 背中心から脇まで張った別布。外の大きな裂け目より上で短くちぎれている。
    p = Loft('lining', COAT_BONES, 262, 'purple', step=.011)
    strips = []
    for i, a in enumerate(np.linspace(0, np.pi/2, 17)):
        nx, ny = np.cos(a), np.sin(a)
        edge = [.372, .397, .344, .385, .353, .402, .343, .395, .356, .379,
                .369, .382, .339, .353, .294, .317, .287][i]
        inner, outer = [], []
        for j, (z, w, side, back) in enumerate([(1.241, .207, .075, .175),
                                               (1.006, .301, .072, .209),
                                               (.82, .39, .06, .23),
                                               (.591, .514, .075, .269),
                                               (edge, .583, .103, .299)]):
            drape = (.009*np.cos(a*23)+.006*np.cos(a*13))*(j/4)
            x = (w+drape)*nx
            y = side+(back-side+drape)*ny
            inner.append((x, y, z))
            outer.append((x+.011*nx, y+.011*ny, z))
        strips.append(inner+outer[::-1])
    p.loft(strips, folded=True)
    return p


def uniform():
    c = Loft('coat', COAT_BONES, 1060, 'navy', step=.01)
    # 前端から脇を回って背の中心へ。前合わせ、裾の裂け目の小口まで厚みを付ける。
    # 裂け目の一番高い所とその上の断面 (.489) の間に余裕を持たせる。
    hem = [.31, .384, .287, .36, .239, .351, .294, .416, .306, .389, .294,
           .373, .277, .396, .278, .37, .321, .398, .265, .346, .292, .393,
           .323, .375, .261, .38, .31, .395, .276, .361, .303, .384, .264]
    angles = np.r_[np.linspace(-1.46, 0, 11), np.linspace(0, np.pi/2, 23)[1:]]
    fold = np.array([.0, .007, .018, -.01, .014, .015, -.013, -.007, .012, .004,
                     .0, -.012, .006, .021, .008, -.014, .006, .012, -.018, .004,
                     .009, .012, -.021, -.008, .002, .016, .007, -.009, .004, .012,
                     -.002, .008, -.01])
    rings = []
    for j, a in enumerate(angles):
        nx, ny = np.cos(a), np.sin(a)
        outside, inside = [], []
        for i, (z, start, front, w, side, back) in enumerate(COAT):
            f = ss(1.2, .31, z)
            if i == len(COAT)-1:
                z = hem[j]-.06*ss(0., .88, ny)-.088*ss(.927, 1., ny)
                if j == len(angles)-1:
                    z = .201
            flutter = f * fold[j] * .75
            if a < 0:
                t = a / 1.46 + 1
                x = start + (w-start) * np.sin(t * np.pi/2)
                y = front + (side-front) * (1-np.cos(t * np.pi/2))
            else:
                x = w * nx
                y = side + (back-side) * ny
            if j == len(angles)-1:
                x = 0.
            if i == 0:
                z -= .013*nx
                y += .027*ny
            if i == len(COAT)-1:
                x += (.32-hem[j])*.15*nx
                y += (.32-hem[j])*.16*ny
            x, y = x+nx*flutter, y+ny*flutter
            h = .017 + .008*ss(1.25, 1.6, z)
            outside.append((x, y, z))
            inside.append((x-h*nx, y-h*ny, z))
        rings.append(outside+inside[::-1])
    c.loft(rings, folded=True)

    # 学ランの立て襟。付け根を前身頃に入れ、奥へ回り込ませる。
    collar = Loft('collar', 'chest', 152, 'navy', step=.004)
    rings = []
    for t in np.linspace(0, 1, 11):
        a = -.81 + (np.pi/2+.81)*t
        nx, ny = np.cos(a), np.sin(a)
        rings.append([((w-off)*nx, .004+(d-off)*ny, z-.055*ss(.36, 1., t))
                      for z, w, d, off in [(1.696, .184, .245, 0), (1.768, .202, .219, 0),
                                           (1.851, .219, .19, 0), (1.851, .219, .19, .017),
                                           (1.768, .202, .219, .017), (1.696, .184, .245, .017)]])
    collar.loft(rings, folded=True)
    # 前合わせのボタンは着る人の右側の一列だけ。
    buttons = solid('buttons', COAT_BONES, 120, .0021)
    buttons.only = 'R'
    for z, x, y in BUTTONS:
        buttons.ball((x, y, z), (.0125, .011, .0145), rot(0, 0, 15), mat='gold', k=.001)
    return [c, lining(), collar, buttons]


def arms():
    # 肩先は水平に張り、脇の下に向かって袖をたたむ。下の二段が折り返した袖口。
    sleeve = Loft('sleeve', ['clav', 'arm'], 564, 'navy', step=.0048)
    sleeve.stack([(1.757, .27, .01, .097, .102, -.002),
                  (1.746, .272, .012, .105, .114, -.002),
                  (1.674, .284, .012, .107, .129, -.002),
                  (1.613, .290, .018, .098, .117, .02),
                  (1.582, .299, .021, .104, .121, .034),
                  (1.557, .296, .021, .084, .092, .026),
                  (1.526, .294, .024, .096, .11, -.011),
                  (1.502, .298, .027, .088, .099, -.01),
                  (1.454, .302, .031, .096, .105, .006),
                  (1.45, .302, .031, .105, .114, .005),
                  (1.39, .305, .033, .108, .113, .003),
                  (1.384, .305, .033, .082, .093, .003)], n=18, smooth=True)
    e = solid('elbow', 'arm', 118, .005)
    e.block((.305, .032, 1.369), (.082, .086, .079), rot(-8, -7, 6), chip=.42,
            k=.005, mirror=True)
    # 一枚の長い面を残した前腕。内側は絞り、手首へ太くして小口を一段落とす。
    f = Loft('forearm', 'fore', 236, step=.004)
    f.stack([(1.352, .305, .03, .067, .069, .013), (1.333, .306, .028, .085, .083, .014),
             (1.311, .309, .023, .094, .099, .015), (1.129, .343, -.003, .099, .098, .012),
             (1.108, .347, -.008, .099, .094, .012), (1.096, .346, -.009, .079, .078, .009)],
            shape=[(-.55, -.95), (.5, -1), (.9, -.62), (1, .18), (.77, .78),
                   (.21, .98), (-.49, .89), (-.93, .58), (-1, -.32)])
    g = solid('fist', 'hand', 604, .003)
    # 掌のくぼみより手前へ親指を曲げ、残りの指を手の甲から内側に巻く。
    stone(g, [(.287, -.109, 1.104), (.373, -.114, 1.119), (.417, -.092, 1.101),
              (.426, -.121, .969), (.396, -.141, .943), (.341, -.126, .973),
              (.305, -.118, .994), (.267, -.096, 1.026), (.262, -.021, 1.052),
              (.289, .037, 1.094), (.383, .069, 1.108), (.428, .043, .971),
              (.401, .013, .939), (.352, -.01, .991), (.327, -.006, 1.04)])
    g.block((.306, -.073, 1.052), (.05, .06, .06), rot(-3, 22, 8), chip=.48,
            seed=8, k=.005, mirror=True)
    g.block((.278, -.099, .996), (.034, .046, .046), rot(-10, 1, 20),
            chip=.46, seed=15, k=.003, mirror=True)
    for i, y in enumerate([-.11, -.063, -.017, .025]):
        z = [.937, .928, .931, .946][i]
        g.block((.378, y, z+.012), (.055, .024, .045), rot(4, -38, -4),
                chip=.31, seed=i+6, k=.002, mirror=True)
        g.block((.323, y+.007, z-.006), (.039, .024, .026), rot(3, 23, 1),
                chip=.36, seed=i+3, k=.002, mirror=True)
    return [sleeve, e, f, g]


PANTS = [
    (1.315, .120, .013, .115, .155), (1.238, .124, .01, .127, .16),
    (1.104, .133, .003, .147, .156), (1.035, .142, -.005, .15, .16),
    (.935, .159, -.016, .151, .152), (.774, .183, -.038, .138, .14),
    (.704, .193, -.043, .133, .129), (.654, .199, -.039, .13, .128),
    (.597, .205, -.024, .139, .132), (.477, .224, -.004, .146, .138),
    (.365, .241, .011, .159, .147), (.294, .25, .014, .179, .157)]


def trousers():
    # 一続きの腰に股下をつなぐ。脚の断面は膝で一度絞り、裾を破れた形で広げる。
    p = Loft('pants', ['hips', 'thigh', 'shin'], 926, 'navy', step=.007)
    p.stack([(1.328, 0, .01, .235, .161), (1.249, 0, .012, .25, .178),
             (1.166, 0, .012, .263, .18), (1.115, 0, .009, .26, .17),
             (1.066, 0, .011, .213, .146), (1.032, 0, .012, .131, .102)],
            half=True, smooth=True, n=24)
    # 裾の内側は足首まで絞って靴の上へかぶせる。
    rings = []
    tooth = [.008, .061, -.014, .047, .014, .067, -.008, .058, -.021, .043,
             -.004, .08, .0, .067, .016, .067, -.006, .059, .012, .063, -.016, .052,
             .02, .068, -.01, .05, -.012, .067, .013, .082, -.005, .055]
    a = (np.arange(len(tooth))-.34) * 2*np.pi/len(tooth)
    for i, (z, x, y, w, d) in enumerate(PANTS):
        fold = (.008*np.sin(a*7+z*7)+.006*np.sin(a*4-z*9))*ss(.64, .29, z)
        dz = np.array(tooth) if i == len(PANTS)-1 else np.zeros(len(a))
        if i in (5, 7, 8):
            dz -= np.cos(a*2+.5)*.022
        r = np.c_[np.maximum(.0005, x+(w+fold-dz*.09)*np.sin(a)),
                  y-(d+fold-dz*.08)*np.cos(a), z+dz]
        rings.append(r)
    rings.append(rings[-1]*[.76, .76, 1]+[.25*.24, .014*.24, .023])
    p.loft(rings)
    belt = Loft('belt', 'spine', 140, 'belt', step=.004)
    belt.stack([(1.36, 0, .004, .223, .18), (1.355, 0, .004, .241, .193),
                (1.302, 0, .004, .244, .192), (1.297, 0, .004, .235, .189)],
               half=True, n=24)
    buckle = Loft('buckle', 'spine', 102, 'gold', step=.002)
    rim = []
    for y, w, d in [(-.179, .05, .03), (-.196, .054, .032), (-.203, .05, .028),
                    (-.203, .045, .023), (-.192, .042, .021)]:
        rim.append([(x, y, 1.33+z) for x, z in [(0, d), (w-.004, d), (w, d-.004),
                    (w, .004-d), (w-.004, -d), (0, -d)]])
    buckle.loft(rim, half=True)
    return [p, belt, buckle]


def feet():
    # 左右で爪先を開き、台と歯は足の裏と同じ向きに置く。
    foot = solid('feet', 'foot', 558, .0036)
    wood = Loft('geta', 'foot', 172, 'wood', step=.006)
    strap = solid('strap', 'foot', 206, .0029)
    R = rot(0, 0, 19)

    def pos(x, y, z):
        return np.array([.25, .029, 0]) + R @ [x, y, z]

    for y, z, w, d, h in [(-.069, .079, .136, .221, .026),
                         (-.21, .028, .122, .037, .028), (.07, .028, .122, .037, .028)]:
        block = []
        for dz, b in [(-h, .004), (.004-h, 0), (h-.004, 0), (h, .004)]:
            block.append([pos(s*(w-b), y+q*(d-b), z+dz)
                          for s, q in [(-1, -1), (1, -1), (1, 1), (-1, 1)]])
        wood.loft(block)
    foot.block(pos(0, .013, .211), (.105, .116, .114), R, chip=.45, seed=6,
               k=.009, mirror=True)
    foot.ball(pos(0, -.074, .171), (.118, .16, .079), R @ rot(18), k=.014, mirror=True)
    foot.block(pos(0, -.11, .155), (.114, .087, .055), R, chip=.41, seed=7, k=.008, mirror=True)
    for i, (x, w) in enumerate([(-.077, .043), (-.01, .026), (.035, .023),
                                (.076, .020), (.11, .016)]):
        foot.block(pos(x, -.221+i*.01, .134), (w, .054, .034-i*.002), R,
                   chip=.41, seed=i, k=.002, mirror=True)
    for s in (-1, 1):
        strap.chain([(*pos(x, y, z), .013) for x, y, z in [
            (-.035, -.232, .146), (-.031+s*.024, -.204, .178),
            (s*.077, -.155, .197), (s*.112, -.098, .178), (s*.121, -.07, .107)]],
            n=4, mat='white', mirror=True, k=.004)
    return [foot, wood, strap]


def hair():
    bones = ['head', 'chest', 'hair1', 'hair2']
    base = Loft('underhair', bones, 170, 'hair', step=.008)
    base.stack([(1.928, 0, .012, .09, .081), (1.869, 0, .028, .111, .102),
                (1.798, 0, .101, .15, .108), (1.702, 0, .182, .214, .095),
                (1.535, 0, .223, .274, .109), (1.375, 0, .252, .286, .109),
                (1.225, 0, .283, .23, .108), (1.048, 0, .325, .125, .074),
                (.944, 0, .356, .021, .041)], half=True, smooth=True)
    m = Loft('mane', bones, 1250, 'hair', 'glint', step=.0065)
    # 各束は根元で重なり、中腹で膨らみ、毛先だけが外を向く。菱形の断面に光沢を沿わせる。
    def lock(a, b, c, w, d=.031, half=False):
        a, b, c = np.array([a, b, c])
        side = np.cross(c-a, [0, 1, 0])
        side /= np.linalg.norm(side)
        n = np.cross(side, c-a)
        n /= np.linalg.norm(n)
        if half:
            profile = [(0, 1), (.47, .75), (1, 0), (0, -1)]
            light = [.32, .97, 0., 0.]
        else:
            profile = [(-1, 0), (-.23, .95), (.1, 1), (.65, .46), (1, 0), (0, -1)]
            light = [0., .48, 1., .21, 0., 0.]
        rings, gloss = [], []
        for p, width, k in [(a, .29, .12), (b, 1, .83), (.54*b+.46*c+[0, .009, -.008], .59, .68),
                            (c, .071, .04)]:
            rings.append([p+side*(u*w*width)+n*(v*d*width) for u, v in profile])
            gloss.append(np.array(light)*k)
        # 先端にごく小さい断面を残すと、縮約後も各房の先が尖ったままになる。
        m.loft(rings, half=half, colour=gloss)

    # 横へ跳ねる房。上は後頭部、下は肩の後ろを回り込む。
    for x, y, z, tx, ty, tz, w in [
        (.047, .042, 1.931, .158, .045, 1.867, .033),
        (.054, .064, 1.909, .209, .084, 1.835, .033),
        (.072, .095, 1.887, .254, .122, 1.786, .043),
        (.104, .143, 1.851, .304, .155, 1.733, .048),
        (.137, .177, 1.795, .345, .195, 1.649, .048),
        (.201, .191, 1.732, .424, .185, 1.569, .056),
        (.229, .212, 1.656, .475, .164, 1.482, .051),
        (.242, .225, 1.601, .47, .196, 1.391, .047),
        (.246, .236, 1.523, .506, .139, 1.333, .05),
        (.247, .235, 1.462, .563, .136, 1.208, .046),
        (.261, .243, 1.376, .537, .144, 1.143, .041),
    ]:
        top = ss(1.69, 1.86, tz)
        tx -= .047*ss(1.37, 1.18, tz)
        tz += .026*ss(1.56, 1.16, tz)-.027*top
        lock((x*.82, y-.012, z-.016), (.58*x+.42*tx, y+.023, tz+.34*(z-tz)-.021),
             (tx, ty-.026+.041*top, tz+.012), w*(.55+.17*top), .017-.004*top)
    # 背面。縦の列がそろわないように、段ごとに根元と房数を変える。
    for z, y, tips in [
        (1.936, .073, [(.037, .234, 1.724), (.133, .195, 1.768), (.194, .14, 1.787)]),
        (1.852, .169, [(.088, .337, 1.556), (.189, .312, 1.595), (.288, .248, 1.624)]),
        (1.719, .283, [(.047, .399, 1.413), (.133, .386, 1.44), (.247, .346, 1.477),
                       (.358, .278, 1.522)]),
        (1.578, .328, [(.098, .43, 1.273), (.192, .415, 1.296), (.304, .357, 1.325),
                       (.372, .281, 1.397)]),
        (1.449, .379, [(.049, .462, 1.148), (.153, .45, 1.171), (.232, .406, 1.212),
                       (.316, .341, 1.227)]),
        (1.317, .396, [(.085, .445, 1.023), (.172, .424, 1.061), (.254, .357, 1.115)]),
        (1.205, .4, [(.041, .449, .97), (.128, .409, .996)]),
    ]:
        for i, (tx, ty, tz) in enumerate(tips):
            x = tx*(.18 if z > 1.8 else .35 if z > 1.49 else .64)
            yy = y-.71*x*x
            upper = ss(1.68, 1.93, z)
            lock((x, yy-.058, z-.017), (x*.65+tx*.35+.009, .45*yy+.55*ty+.017, .51*z+.49*tz),
                 (tx*.94, ty+.055, tz-.013), .045+min(i, 2)*.005-.014*upper, .032-.01*upper)
    for z, y, tz, ty in [(1.915, .092, 1.652, .32), (1.77, .25, 1.495, .394),
                         (1.56, .36, 1.253, .45), (1.223, .422, .88, .404)]:
        lock((0, y-.047, z), (0, (y+ty)*.5+.02, (z+tz)*.5), (0, ty+.06, tz), .047, .029, True)
    return [base, m]


def parts():
    return torso() + head() + uniform() + arms() + trousers() + feet() + hair()


def sheets():
    return []


def displace(part, P, N):
    if part in ('head', 'jaw', 'chest', 'elbow', 'fist', 'feet', 'neck'):
        return grain(part, P, N)
    if part in ('mane', 'coat', 'lining', 'visor', 'collar', 'buckle', 'cap'):
        return .42 * grain(part, P, N)
    return np.zeros(len(P))


COLOURS = {k: np.array(v) / 255. for k, v in PALETTE.items()}


def dye(C, colour, amount):
    c = COLOURS[colour] if isinstance(colour, str) else np.array(colour)/255.
    return C+(c-C)*np.clip(amount, 0, 1)[:, None]


def line(d, width, feather=.002):
    return ss(width+feather, width-feather, abs(d))


def expression(part, P, C):
    x, y, z = P.T
    front = ss(-.095, -.134, y)
    lip = np.interp(x, [0, .006, .018, .025, .034, .04], [1.818, 1.82, 1.818, 1.815, 1.807, 1.794])
    if part == 'head':
        C = dye(C, 'dark', .72*ss(.045, .081, x)*ss(-.098, -.135, y))
        C = dye(C, 'dark', .89*ss(1.856, 1.897, z)*front)
        C = dye(C, 'core', .9*front*ss(1.816, 1.821, lip)*ss(-.146, -.128, y))
        # 深い眼窩。上瞼の下にだけ細い白目と濃い瞳を残す。
        u = (x-.04)/.019
        v = z-1.881-.14*(x-.04)
        orbit = np.hypot(u/1.32, v/.018)
        C = dye(C, (48, 40, 32), .95*ss(1.52, .73, orbit)*front)
        C = dye(C, 'ink', ss(1.25, .86, np.hypot(u, v/.009))*front)
        eye = ss(1.05, .89, abs(u))*ss(.004, .0025, v)*ss(-.006, -.004, v-.004*u*u)
        C = dye(C, (115, 111, 91), eye*front)
        iris = np.hypot((x-.037)/.007, (z-1.882)/.008)
        C = dye(C, (28, 23, 18), ss(1.22, .9, iris)*front)
        C = dye(C, (238, 227, 199), ss(.0026, .0009, np.hypot(x-.041, z-1.882))*front)
        brow = np.interp(x, [.009, .018, .051, .072], [1.89, 1.891, 1.9, 1.901])
        C = dye(C, 'ink', .96*line(z-brow, .005)*ss(.007, .014, x)*ss(.072, .064, x)*front)
        C = dye(C, 'dark', .78*line(v+.013+.09*x, .002)*ss(1., .8, abs(u))*front)
        # 鼻の稜、鼻孔と頬から続く斜めの短い切れ込み。
        C = dye(C, 'sand', .7*ss(-.154, -.173, y)*ss(1.84, 1.854, z))
        C = dye(C, 'ink', ss(1.847, 1.841, z)*ss(-.153, -.164, y))
        C = dye(C, 'ink', .87*line(z-1.843+.18*x, .002)*line(x-.013, .005)*front)
        C = dye(C, 'dark', .65*line(x-.048-.36*(z-1.831), .002)*line(z-1.828, .022)*front)
        C = dye(C, 'core', ss(-.141, -.125, y)*ss(-.102, -.129, y)*ss(1.824, 1.817, z)*ss(.036, .024, x))
        C = dye(C, 'dark', .72*line(x-.083, .006)*line(z-1.868, .014)*ss(-.045, -.075, y))
        C = dye(C, 'hair', ss(.071, .078, x)*ss(-.055, -.076, y)*ss(1.846, 1.886, z))
        C = dye(C, 'black', ss(1.899, 1.904, z))
    else:
        C = dye(C, 'sand', .81*line(z-lip+.005, .0025)*front*ss(.031, .021, x))
        C = dye(C, 'dark', line(z-1.808+3*x*x, .0032)*ss(.021, .015, x)*front)
        C = dye(C, 'core', .87*ss(1.789, 1.777, z))
    return dye(C, 'ink', line(z-lip, .0028, .0014)*ss(.042, .035, x)*front)


def sandstone(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    # 側面と下面の落ちた色を、正面の広い切り口と分ける。
    back = ss(-.04, .086, y)*.54+ss(-.15, .68, ny)*.46
    C = dye(C, 'dark', (.24*back+.51*ss(-.34, -.87, nx)+.54*ss(.05, -.42, nz)))
    C = dye(C, 'core', .86*ss(-.35, -.83, nz))
    C = dye(C, 'sand', .62*ss(.11, .69, nz))
    C = dye(C, 'sand', .38*ss(-.7, -.99, ny))
    grain = noise(P*13)+.22*(noise(P*43)-.5)
    C = dye(C, 'edge', .24*ss(.59, .64, grain))
    C = dye(C, 'dark', .30*ss(.41, .34, grain))
    if part in ('head', 'jaw'):
        return expression(part, P, C*.92)
    if part == 'neck':
        C = dye(C, 'dark', .93*ss(.079, .039, x)*ss(1.715, 1.783, z))
        C = dye(C, 'sand', .56*line(x-.067-.22*(z-1.78), .015, .009)*ss(-.02, -.078, y))
    if part == 'chest':
        front = ss(-.086, -.135, y)
        # 沈んだ縁と、光の当たる切断面を一段ずつ描き分ける。
        for yy, dx, profile in PLATES:
            gap = y-yy-dx*x
            span = ss(min(b for a, b in profile)-.01, min(b for a, b in profile), z)
            span *= ss(max(b for a, b in profile)+.01, max(b for a, b in profile), z)
            span *= ss(max(a for a, b in profile)+.013, max(a for a, b in profile), x)
            C = dye(C, 'core', .84*span*ss(.006, .023, gap)*front)
            C = dye(C, 'edge', .54*span*line(gap-.003, .003)*ss(.09, .53, nz))
        C = dye(C, 'ink', .91*front*line(x, .0055)*ss(1.743, 1.704, z))
        C = dye(C, 'dark', .34*ss(.091, .153, x)*front)
        for a, b, slope, end in [(1.606, .024, -.19, .177), (1.55, .016, -.217, .133),
                                  (1.474, .012, -.12, .11), (1.4, .007, -.10, .09)]:
            level = a+slope*np.maximum(x-b, 0.)
            C = dye(C, 'ink', .93*line(z-level, .005, .0025)*ss(end, end-.025, x)*front)
            C = dye(C, 'dark', .52*line(z-level-.011, .006)*ss(end, end-.02, x)*front)
        C = dye(C, 'dark', .85*ss(.094, .168, x)*ss(1.596, 1.54, z))
        # 胸板の下側の斜面。脇には短い斜めの石の割れ目。
        lower = 1.609-.193*np.maximum(x-.02, 0.)
        C = dye(C, 'dark', .8*ss(lower+.034, lower+.014, z)*ss(lower-.005, lower+.002, z)*front)
        C = dye(C, 'edge', .5*line(z-lower-.033, .003)*front)
        for h in [1.526, 1.48, 1.432, 1.384]:
            q = z-h-.61*(x-.118)
            v = ss(.102, .132, x)*front
            C = dye(C, 'core', .79*line(q, .004)*v)
            C = dye(C, 'sand', .41*line(q-.014, .007)*v)
    if part == 'forearm':
        u = x-.346+(z-1.106)*.18
        v = z-.135*u
        C = dye(C, 'dark', .78*ss(.044, .068, abs(u)))
        C = dye(C, 'edge', .68*line(abs(u)-.05, .0023, .002)*ss(-.043, -.071, y)*ss(.3, .55, grain))
        C = dye(C, 'edge', .78*line(v-1.312, .003)*ss(.014, -.056, y)*ss(.3, .55, grain))
        C = dye(C, 'dark', .16*ss(.16, .75, ny))
        C = dye(C, 'sand', .38*ss(.38, .84, ny)*line(u-.015, .048, .014))
        C = dye(C, 'dark', .96*ss(1.135, 1.108, v))
        C = dye(C, 'core', line(v-1.102, .006))
    if part == 'elbow':
        C = dye(C, 'dark', .9*ss(1.357, 1.33, z))
    if part == 'fist':
        front = ss(-.015, -.104, y)
        C = dye(C, 'core', .89*line(z-1.1, .017, .008))
        C = dye(C, 'dark', .75*ss(1.0, .915, z)+.38*ss(.354, .388, x))
        C = dye(C, 'ink', .78*line(x-.326-.38*(z-1.04), .004)*front)
        C = dye(C, 'ink', .76*line(z-1.026+.56*(x-.286), .004)*ss(.32, .30, x)*front)
        C = dye(C, 'core', .75*line(z-.95-.39*(x-.37), .004)*ss(.31, .34, x)*front)
        C = dye(C, 'core', .75*line(z-.945+.76*(x-.349), .004)*ss(.39, .36, x)*front)
        C = dye(C, 'dark', .66*line(x-.311+.14*(z-.995), .009)*line(z-.992, .043)*front)
        for t in [-.087, -.04, .005]:
            C = dye(C, 'ink', .94*line(y-t+.14*(x-.378), .003)*ss(.998, .955, z))
        # 背面の手の甲にある細い紺の留め布と三つの鋲。
        tab = ss(.034, .048, y)*ss(.381, .389, x)*line(z-1.031, .064)
        C = dye(C, 'navy', tab)
        for hz in [1.066, 1.029, .991]:
            C = dye(C, 'gold', line(np.hypot(x-.405, z-hz), .010)*tab)
    if part == 'feet':
        u, v = ((P-[.25, .029, 0]) @ rot(0, 0, 19))[:, :2].T
        C = dye(C, 'dark', .84*ss(.19, .27, z)+.79*ss(.149, .108, z))
        for tx in [-.036, .012, .056, .095]:
            C = dye(C, 'core', .91*line(u-tx, .003)*ss(-.184, -.223, v))
        C = dye(C, 'dark', .7*line(v+.091, .004, .004))
        C = dye(C, 'core', .65*line(z-.196-.14*v, .003)*ss(-.01, -.056, v))
        C *= .85
    elif part == 'fist':
        C *= .97
    elif part == 'chest':
        C *= .97
    return C


def cloth(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    f = noise(P*[17, 17, 4]+1)*.76 + noise(P*[36, 36, 6])*.24
    shadow = .48*ss(.13, -.48, nz)+.48*ss(.42, .30, f)
    light = .28*ss(.53, .71, f)+.54*ss(.27, .8, nz)
    front = ss(-.005, -.076, y)
    if part == 'lining':
        t = np.arctan2(x, y-.075)
        folds = .5+.5*np.cos(21*t+.53*np.sin(7*t)+2*z)
        shade = .6*shadow+.62*ss(.5, 1.17, z)+.46*ss(.59, .17, folds)
        C = dye(C, 'plum', .82*shade)
        C = dye(C, (147, 55, 157), .48*ss(.86, .98, folds)*ss(.8, .43, z))
        # 裏布の折り返しも濃紺。歩いたときに裂け目からのぞく端をそろえる。
        return dye(C, 'deep', ss(-.04, .29, ny)*ss(.52, .37, z))
    if part == 'coat':
        edge = np.interp(z, COAT[::-1, 0], COAT[::-1, 1])
        u = x-edge
        outer = dye(C, 'deep', shadow+.57*ss(.24, .01, abs(nx))*ss(-.145, -.201, y))
        outer = dye(outer, 'blue', light*.72)
        outer = dye(outer, 'black', .8*line(u-.006, .005)*front)
        outer = dye(outer, 'deep', .84*line(u-.064, .004)*front*ss(1.397, 1.633, z))
        outer = dye(outer, 'blue', .43*line(u-.014, .005)*front)
        outer = dye(outer, 'deep', line(x-.007, .004)*ss(.12, .23, y))
        outer = dye(outer, 'deep', .51*ss(.5, .31, z))
        back = ss(.06, .27, y)
        outer = dye(outer, (37, 48, 83), .36*back*ss(.31, .56, z))
        # 細い折り山。脇から裾へ向けて広がる形に沿わせる。
        sweep = x/np.interp(z, COAT[::-1, 0], COAT[::-1, 3])
        outer = dye(outer, (65, 77, 131), .4*line(sweep-.895, .026, .014)*ss(.91, .59, z))
        outer = dye(outer, 'deep', .5*line(sweep-.795, .025, .014)*ss(1.02, .47, z))
        outer = dye(outer, 'black', .78*ss(.06, .24, y)*ss(.05, -.4, ny))
        return outer
    C = dye(C, 'deep', shadow)
    C = dye(C, 'blue', light)
    if part == 'sleeve':
        u = x-.299
        C = dye(C, (15, 18, 43), .39*ss(1.745, 1.62, z))
        cuff = 1.451+.1*u-1.42*u*u
        C = dye(C, 'black', .91*line(z-cuff, .004))
        C = dye(C, 'blue', .86*line(z-cuff+.009, .005))
        C = dye(C, (63, 67, 118), .53*line(z-cuff+.032, .018)*ss(.03, -.075, y))
        C = dye(C, 'deep', .96*ss(1.412, 1.387, z))
        for k, h in [(1.18, 1.563), (.48, 1.535), (-.19, 1.513)]:
            q = z-h-k*u
            C = dye(C, 'deep', .87*line(q, .007, .006)*ss(.100, .058, abs(u-.012)))
            C = dye(C, 'blue', .31*line(q-.015, .006, .006))
        C = dye(C, (101, 108, 166), .61*line(z-1.747+.09*u, .004, .003))
    if part == 'collar':
        C = dye(C, 'deep', .51*ss(.1, -.45, nx))
        C = dye(C, (133, 139, 163), .75*ss(.05, -.11, y)*ss(-.18, -.57, nx)
                *ss(1.786, 1.81, z)*ss(1.86, 1.844, z))
    if part == 'pants':
        cx = np.interp(z, *np.array(PANTS)[::-1, :2].T)
        u = x-cx
        C = dye(C, 'deep', .78*ss(-.048, -.115, u)*ss(1.12, 1.037, z)+.55*ss(.085, .145, u))
        C = dye(C, (63, 67, 134), .36*line(u-.046, .055, .018)*line(z-.916, .144, .032)*front)
        # 裾のフレアに沿う長い折り山。膝の下の暗い谷から切り替える。
        calf = ss(.71, .49, z)*front
        C = dye(C, (50, 56, 106), .78*calf*line(u+.023, .097, .035))
        ridge = u+.04-.15*(z-.37)
        C = dye(C, 'blue', .44*line(ridge, .018+.016*ss(.6, .34, z), .015)*calf)
        C = dye(C, 'deep', .69*line(ridge-.067+.15*(z-.37), .016, .013)*calf)
        C = dye(C, 'blue', .42*line(u-.091+.24*(z-.4), .011, .009)*calf)
        knee = np.interp(u, [-.144, -.089, -.032, .018, .06, .1, .15],
                         [.781, .754, .72, .716, .731, .79, .797])
        C = dye(C, 'deep', .81*ss(knee+.006, knee-.005, z)*ss(.567, .704, z)*front)
        for h, slope, start, end in [(.834, -.68, -.127, -.012), (.807, -.35, -.108, .012),
                                     (.789, -.76, -.117, -.054), (.721, .93, .067, .151),
                                     (.644, .53, -.053, .111), (.609, .26, -.028, .078),
                                     (.581, 1.16, -.041, .091), (.635, -.37, -.143, -.05)]:
            t = (u-start)/(end-start)
            width = .019 * np.maximum(1-abs(t-.46)*1.86, 0.)
            q = z-h-slope*(u-.5*(start+end))
            v = (t>0)*(t<1)*front
            C = dye(C, 'deep', .85*line(q, width)*v)
            C = dye(C, 'blue', .46*line(q-width*1.3, width*.47)*v)
        for h, k in [(1.26, .23), (1.226, .31), (1.198, .27), (1.14, -.17), (1.102, .36)]:
            q = z-h-k*(x-.092)
            v = line(x-.13, .103, .03)*front
            C = dye(C, 'deep', .87*line(q, .009, .007)*v)
            C = dye(C, 'blue', .43*line(q-.014, .007, .006)*v)
        C = dye(C, 'black', .8*line(x-.026, .0025)*ss(1.091, 1.12, z)*front)
        C = dye(C, 'deep', .68*line(u-.006, .002)*ss(1.009, 1.141, z)*front)
        C = dye(C, 'blue', .24*line(u-.017, .003)*front)
    if part == 'cap':
        C = dye(C, 'black', .98*ss(1.957, 1.946, z+.147*x))
        C = dye(C, (72, 66, 60), .74*ss(.02, .003, x)*ss(1.953, 1.943, z)*front)
        C = dye(C, 'deep', .53*ss(1.952, 1.969, z))
        C = dye(C, 'blue', .57*line(z-1.998, .0028))
        for k, h in [(-.32, 1.966), (.21, 1.969), (-.24, 1.991)]:
            C = dye(C, 'black', .82*line(z-h-k*x, .003, .002))
        C *= .89
    return C


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part in ('head', 'jaw', 'chest', 'neck', 'forearm', 'elbow', 'fist', 'feet'):
        return sandstone(part, P, N, C, noise)
    if part in ('coat', 'lining', 'sleeve', 'cap', 'collar', 'pants'):
        return cloth(part, P, N, C, noise)
    if part == 'visor':
        C = dye(C, (67, 59, 54), .8*ss(.034, .005, x)*ss(-.156, -.19, y))
        return dye(C, (191, 168, 119), .86*line(z-1.916+.018*(x/.085)**2.4, .0018)
                   *ss(-.31, -.86, ny))
    if part == 'underhair':
        return C
    if part == 'mane':
        streak = noise(P*[56, 40, 10])
        C = dye(C, 'black', .56*ss(.45, .26, streak)+.66*ss(.05, -.56, nz))
        C = dye(C, 'glint', .24*ss(.6, .72, streak)*ss(.07, .45, ny))
        return dye(C, 'hair', .58*ss(.26, .7, nz))
    if part == 'belt':
        C = dye(C, 'navy', line(x-.108, .012))
        return dye(C, 'black', .8*line(abs(x-.108)-.012, .002)*ss(.012, -.11, y))
    if part in ('buttons', 'badge', 'buckle'):
        if part == 'buckle':
            C = dye(C, 'belt', ss(-.201, -.192, y))
        C = dye(C, (119, 75, 17), .95*ss(.04, -.63, nz))
        return dye(C, (255, 237, 124), .94*ss(.14, .72, nz))
    if part == 'geta':
        u, v = ((P-[.25, .029, 0]) @ rot(0, 0, 19))[:, :2].T
        grain = noise(np.c_[u*9, v*4, z*107])
        C = dye(C, (42, 30, 14), .74*ss(.056, .047, z)+.47*ss(.53, .72, grain))
        C = dye(C, 'ink', .72*line(z-.053, .004))
        return dye(C, (141, 108, 49), .73*line(z-.099, .003))
    if part == 'strap':
        return dye(C, 'dark', .81*ss(.09, -.62, nz))
    return C


def detail(part, HP, HN, Scales, noise):
    def relief(q):
        h = np.zeros(len(q))
        rough = .89
        if part in ('head', 'jaw', 'chest', 'forearm', 'fist', 'elbow', 'feet', 'neck'):
            h = .00045*noise(q*74)+.0011*noise(q*23)
        if part in ('buttons', 'buckle', 'badge'):
            rough = .32
        if part in ('coat', 'sleeve', 'pants', 'mane'):
            h = .0014*noise(q*[29, 28, 6])
        return h, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return relief

