"""白髪の人形師。銀の仮面と木の爪杖、紅い裏絹を翻す紫の長衣。"""
from functools import lru_cache

import numpy as np
from numpy import cos, sin, pi

from joker import Loft, MOTION, mix, stripe, displace, sheets
from sculpt import Part, rot, smoothstep as ss, spline

NAME = 'joker_ssr'
CRISP = True
EXTRA = {'bound': 1.91, 'glow': .57, 'dim': .52}
SHADE = (.57, .54, .66)
PALETTE = {
    'skin': (56, 18, 86), 'shadow': (15, 4, 27), 'rim': (123, 47, 180),
    'red': (215, 4, 32), 'wine': (72, 1, 13),
    'porcelain': (255, 255, 255), 'ice': (135, 142, 177),
    'silver': (244, 246, 255), 'black': (10, 4, 15),
    'wood': (255, 208, 134), 'claw': (13, 6, 12),
}
TEXEL = {'mask': 3.85, 'diadem': 1.65, 'cap': .87, 'locks': .86,
         'gown': 1.19, 'train': 1.05, 'tails': .90, 'wrap': 1.12, 'ruff': 1.1,
         'staff': 1.22, 'talons': 1.1, 'grip': 1.52, 'cuff': 1.14,
         'sleeve': 1.00, 'silk': .97, 'drape': .87}


def rgb(k):
    return np.asarray(PALETTE[k] if isinstance(k, str) else k) / 255.


# 採寸単位。高さは裾先を 0、杖の握りを 328 とする。奥行きは背中側が正。
U = .00460
MIRROR = np.array([-1, 1, 1])
SHOULDER = np.array([38., 1, 302])
BEND = np.array([67., -14, 274])
GRIP = np.array([107., -65, 328])
ARM = rot(-12) @ rot(0, -9.2)
FORE = ARM @ rot(-26)
TOOL = FORE @ rot(30)
ELBOW = SHOULDER + (BEND - SHOULDER) @ ARM
HAND = ELBOW + (GRIP - BEND) @ FORE
AXIS = np.array([-.723, -.70, 1.071])


def bind_arm(p):
    return SHOULDER + (np.asarray(p) - SHOULDER) @ ARM


def bind_fore(p):
    return ELBOW + (np.asarray(p) - BEND) @ FORE


def bind_tool(p):
    return HAND + (np.asarray(p) - GRIP) @ TOOL


def bone(parent, a, b):
    return parent, np.asarray(a) * U, np.asarray(b) * U


BONES = {
    'hips': bone(None, (0, 4, 179), (0, 4, 209)),
    'spine': bone('hips', (0, 4, 209), (2, 1, 246)),
    'chest': bone('spine', (2, 1, 246), (6, 0, 310)),
    'neck': bone('chest', (6, 0, 310), (8, -6, 322)),
    'head': bone('neck', (8, -6, 322), (8, -10, 353)),
    'cape1': bone('hips', (0, 4, 177), (0, 9, 105)),
    'cape2': bone('cape1', (0, 9, 105), (0, 19, 27)),
    'clavL': bone('chest', (25, 0, 303), SHOULDER),
    'armL': bone('clavL', SHOULDER, (45, 14, 253)),
    'foreL': bone('armL', (45, 14, 253), (23, 18, 227)),
    'handL': bone('foreL', (23, 18, 227), (14, 22, 220)),
    'toolL': bone('handL', (23, 18, 227), (23, 18, 363)),
    'armR': bone('clavR', SHOULDER * MIRROR, ELBOW * MIRROR),
    'foreR': bone('armR', ELBOW * MIRROR, HAND * MIRROR),
    'handR': bone('foreR', HAND * MIRROR, (HAND + [0, 0, 12]) * MIRROR),
    'toolR': bone('handR', HAND * MIRROR, bind_tool(GRIP + 100 * AXIS) * MIRROR),
    'hair1': bone('head', (8, 2, 344), (6, 57, 328)),
    'hair2': bone('hair1', (6, 57, 328), (3, 72, 216)),
}
BONE_R = {'hips': .25, 'spine': .22, 'chest': .29, 'neck': .09, 'head': .155,
          'cape1': .32, 'cape2': .35, 'clav': .11, 'arm': .125,
          'fore': .14, 'hand': .085, 'tool': .07, 'hair1': .25, 'hair2': .32}
FALL = ['chest', 'spine', 'hips', 'cape1', 'cape2']


def surface(name, tris, bones, right=False):
    p = Loft(name, tris, only='R' if right else True)
    p.bones = [bones] if isinstance(bones, str) else bones
    return p


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1.e-9)


def sweep(part, curve, steps=5, sides=20, transform=None, pitch=2.2, up=(0, 1, 0),
          ripple=0, tag=0):
    """曲線に直交する楕円断面。経度の sin, cos を持たせて継ぎ目を消す。"""
    path = spline(curve, steps)
    center = path[:, :3]
    axis = unit(np.gradient(center, axis=0))
    lateral = unit(np.cross(up, axis))
    deep = np.cross(axis, lateral)
    v, a = np.meshgrid(np.linspace(0, 1, len(path)), np.linspace(0, 2*pi, sides+1),
                       indexing='ij')
    f = 1 + ripple * (cos(5*a + 3*v) + .35*cos(9*a - 4*v))
    dx = (path[:, 3:4].clip(0) * cos(a) * f)[..., None]
    dy = (path[:, 4:5].clip(0) * sin(a) * f)[..., None]
    xyz = center[:, None] + lateral[:, None]*dx + deep[:, None]*dy
    # 切っ先の最終断面はごく細く残す。ゼロ半径の重複頂点を作らない。
    if path[-1, 3] == 0:
        xyz[-1] = .36*xyz[-1] + .64*xyz[-2]
    if transform:
        xyz = transform(xyz)
    part.add_grid(xyz * U, np.stack([cos(a), sin(a), v + tag], -1),
                  loop=True, pitch=U*pitch)


def mane():
    p = surface('locks', 2150, ['head', 'hair1', 'hair2'])
    # 前後の房が重なっても輪の内側に空間を残す。根元・折り返し・尖った毛先。
    lines = [
        [(8, -5, 346, 5), (11, -2, 377, 9), (26, 8, 401, 11),
         (50, 23, 413, 11), (73, 39, 405, 12), (85, 48, 382, 12),
         (81, 55, 351, 11), (59, 57, 323, 10), (43, 63, 298, 8),
         (52, 63, 263, 9), (63, 65, 232, 8), (90, 68, 210, 6),
         (105, 68, 190, 4), (96, 66, 174, 0)],
        [(19, -14, 343, 5), (43, -15, 361, 8), (74, -10, 366, 9),
         (102, -1, 356, 10), (120, 12, 329, 11), (124, 29, 297, 12),
         (114, 45, 274, 12), (90, 66, 252, 10), (81, 81, 229, 9),
         (96, 90, 211, 7), (117, 98, 193, 5), (108, 102, 178, 0)],
        [(18, 1, 344, 5), (53, 15, 363, 9), (90, 34, 356, 11),
         (124, 43, 328, 9), (147, 48, 292, 10), (151, 51, 262, 9),
         (141, 52, 239, 7), (127, 51, 217, 5), (131, 51, 202, 0)],
        [(-3, -16, 342, 5), (-15, -13, 368, 9), (-36, -6, 380, 10),
         (-62, 24, 378, 10), (-87, 51, 351, 11), (-96, 72, 315, 10),
         (-107, 91, 292, 10), (-125, 108, 270, 8), (-129, 111, 247, 6),
         (-115, 109, 227, 0)],
        [(-1, 0, 341, 5), (-17, 11, 368, 8), (-39, 26, 382, 10),
         (-62, 43, 378, 11), (-67, 62, 351, 11), (-62, 72, 322, 11),
         (-41, 80, 295, 11), (-35, 84, 264, 11), (-42, 86, 236, 10),
         (-57, 89, 207, 8), (-57, 89, 181, 5), (-41, 88, 155, 0)],
        [(1, -3, 345, 4), (-20, 5, 362, 8), (-45, 14, 347, 10),
         (-61, 23, 311, 10), (-58, 33, 274, 9), (-58, 44, 240, 8),
         (-85, 56, 215, 7), (-96, 59, 186, 4), (-79, 55, 163, 0)],
    ]
    for line in lines:
        sweep(p, [(x, y, z, w*.94, w*.72) for x, y, z, w in line], ripple=.018, pitch=2.3)
    return p


def head():
    cap = Part('cap', voxel=.0041, tris=128, bone='head', only=True)
    cap.ball(np.array([8, -6, 339])*U, np.array([14, 15, 15])*U, k=.005)
    cap.cone(np.array([8, -4, 332])*U, np.array([7, 0, 302])*U, 10*U, 12*U, k=.012)
    # 頬骨から下を細く落とし、眉間から鼻先までを一枚の陶板で起こす。
    p = surface('mask', 300, 'head')
    profile = spline([(315, 1.8, 3, -22, 0), (317, 5, 5, -21, .4),
                      (322, 9, 8, -19, 1.2), (325, 10.5, 10, -18, 3.6),
                      (330, 12.5, 11, -18, 2.1), (335, 13.9, 12, -17, .9),
                      (340, 14, 12, -16, 0), (345, 11, 9, -14, 0),
                      (347, 1, 1, -13, 0)], 6)
    z, rx, ry, cy, bridge = profile.T
    a = np.linspace(0, 2*pi, 65)
    x = rx[:, None]*sin(a)
    y = cy[:, None] - ry[:, None]*cos(a)
    y -= bridge[:, None] * np.exp(-(x/2.4)**2) * (cos(a) > 0)
    y += .8 * np.exp(-((abs(x)-6)/4.5)**2 - ((z[:, None]-330.8)/2.8)**2) * (cos(a) > 0)
    xyz = np.stack([x+8, y, z[:, None]+0*x], -1)*U
    p.add_grid(xyz, xyz, loop=True, pitch=.0037)
    diadem = Part('diadem', voxel=.00238, tris=240, bone='head', only=True, soft=.001)
    diadem.ball(np.array([8, -9, 342])*U, np.array([16, 20.9, 6.3])*U, k=.002)
    diadem.ball(np.array([8, -29, 344])*U, np.array([7.4, 4.2, 7.4])*U, k=.002)
    for s in (-1, 1):
        diadem.ball(np.array([8+s*13, -19, 343])*U, np.array([4.5, 5, 4.8])*U, k=.005)
    return [cap, p, diadem]


def chevron(x, z):
    # 背へ回り込むにつれ肩口から深く垂れ下がる襞。
    h = np.sqrt((x - 4 - .095*(z-263) - 4*sin(z*.093))**2 + 55)
    return (z - (.37 + .74*ss(315, 242, z))*h - .006*h*h + 2.9*sin(z*.119))*.321


def gown():
    p = surface('gown', 710, FALL)
    # 背のひだを胸元まで連続させ、襟の上端から赤い裏布へ折り込む。
    guide = [(169, -5, 5, 16, 14), (196, -4, 2, 33, 24),
             (223, -3, 0, 32, 23), (248, 0, -1, 26, 21),
             (268, 3, -1, 32, 23), (284, 5, 0, 40, 28),
             (299, 6, 1, 49, 29), (307, 6, 1, 45, 28),
             (316, 7, 0, 34, 26), (324, 8, 0, 27, 23),
             (332, 8, 0, 23, 21), (332, 8, 0, 19, 17),
             (315, 8, 0, 13, 13), (302, 8, 0, 4, 6)]
    path = spline(guide, 7)
    v, a = np.meshgrid(np.arange(len(path))/7, np.linspace(0, 2*pi, 97), indexing='ij')
    h, cx, cy, rx, ry = (q[:, None] for q in path.T)
    front = ss(.10, .92, cos(a))
    x = cx + rx*sin(a)
    z = h - front*(19 - .18*(x-6))*ss(281, 330, h)
    z += ss(.0, -.8, cos(a))*(.11*(x-4))*ss(302, 332, h)
    back = ss(.2, -.65, cos(a))
    t = chevron(x, z)
    q = .50*(z + .24*x - .012*(x-15)**2)
    fold = (1-back)*(cos(q) + .36*cos(2*q)) + back*(cos(t) + .41*cos(2*t))
    r = (2.3*fold*ss(212, 274, z) + .9*cos(7*a+.12*z)) * ss(11.3, 9.7, v)
    xyz = np.stack([x+r*sin(a), cy - (ry+r)*cos(a), z], -1)
    p.add_grid(xyz*U, np.stack([sin(a), cos(a), v], -1), loop=True, pitch=.010)
    return p


def train():
    p = surface('train', 1260, FALL)
    # 前中心から向かって右、背中心、左、前中心の順の断面。
    # 膝下の切り替えを左へ寄せ、裏地を奥へ引く。後ろ中心は波打った長い裾。
    rings = [
        [(0, -14, 250), (10, -13, 250), (17, -11, 250), (20, -9, 250),
         (23, -4, 250), (24, 1, 250), (21, 11, 250), (17, 16, 250),
         (11, 18, 250), (6, 19, 250), (0, 19, 250), (-6, 19, 250),
         (-11, 18, 250), (-16, 16, 250), (-21, 11, 250), (-24, 1, 250),
         (-23, -5, 250), (-21, -9, 250), (-17, -11, 250), (-10, -13, 250)],
        [(0, -26, 225), (12, -25, 226), (23, -22, 225), (31, -17, 222),
         (35, -9, 220), (38, 2, 219), (28, 18, 220), (25, 22, 219),
         (15, 23, 218), (9, 24, 220), (-1, 24, 220), (-10, 24, 220),
         (-16, 23, 220), (-25, 20, 220), (-34, 14, 220), (-39, 0, 220),
         (-37, -12, 219), (-32, -19, 221), (-26, -22, 224), (-15, -25, 225)],
        [(-12, -31, 192), (-8, -31, 193), (1, -31, 192), (12, -29, 189),
         (27, -21, 184), (30, -3, 182), (30, 19, 184), (24, 28, 186),
         (14, 29, 187), (4, 31, 186), (-6, 32, 186), (-14, 31, 186),
         (-22, 30, 186), (-32, 28, 186), (-39, 19, 186), (-48, 0, 188),
         (-46, -14, 189), (-39, -22, 191), (-31, -26, 192), (-19, -29, 193)],
        [(-26, -38, 153), (-23, -38, 153), (-16, -38, 152), (0, -34, 148),
         (15, -22, 143), (26, 2, 147), (34, 24, 148), (27, 34, 149),
         (18, 36, 149), (4, 37, 148), (-7, 42, 146), (-18, 41, 146),
         (-25, 38, 145), (-34, 37, 146), (-41, 28, 150), (-46, 14, 151),
         (-45, -4, 152), (-42, -21, 154), (-38, -28, 154), (-32, -35, 154)],
        [(-25, -35, 110), (-20, -43, 112), (-15, -47, 111), (6, -45, 121),
         (28, -30, 126), (39, -6, 124), (43, 33, 116), (34, 44, 114),
         (25, 46, 112), (13, 52, 110), (0, 56, 108), (-14, 55, 109),
         (-23, 52, 110), (-33, 46, 112), (-40, 37, 113), (-41, 15, 119),
         (-38, -7, 118), (-39, -28, 114), (-35, -39, 112), (-31, -42, 111)],
        [(-21, -30, 81), (-6, -40, 77), (9, -55, 72), (33, -53, 79),
         (54, -35, 92), (63, -5, 88), (56, 41, 84), (44, 54, 82),
         (31, 56, 81), (21, 66, 76), (5, 71, 73), (-10, 72, 72),
         (-23, 66, 74), (-36, 61, 73), (-48, 48, 75), (-58, 21, 73),
         (-64, -14, 72), (-56, -31, 70), (-50, -49, 71), (-41, -44, 75)],
        [(-18, -20, 60), (7, -32, 51), (31, -51, 33), (56, -49, 41),
         (79, -30, 60), (89, -7, 66), (72, 45, 58), (59, 61, 56),
         (40, 66, 50), (22, 83, 43), (6, 80, 37), (-8, 89, 35),
         (-27, 79, 34), (-44, 71, 44), (-50, 53, 43), (-58, 34, 48),
         (-70, -4, 39), (-75, -30, 33), (-68, -50, 33), (-61, -43, 37)],
        [(-17, -7, 52), (17, -28, 37), (17, -43, 0), (44, -42, 16),
         (62, -28, 43), (91, -5, 57), (67, 46, 43), (44, 66, 24),
         (37, 72, 31), (22, 85, 13), (7, 83, 17), (-3, 93, 1),
         (-23, 82, 7), (-30, 76, 30), (-52, 51, 20), (-53, 29, 29),
         (-69, -10, 24), (-67, -33, 15), (-45, -44, 5), (-54, -35, 29)]
    ]
    sections = np.array([spline([r[-1], *r, *r[:2]], 5)[5:-5] for r in rings])
    xyz = spline(sections.reshape(len(rings), -1), 6).reshape(-1, sections.shape[1], 3)
    v, u = np.meshgrid(np.arange(len(xyz))/6, np.linspace(0, 20, sections.shape[1]), indexing='ij')
    t = train_phase(u, v)
    r = (cos(t) + .30*cos(2*t))*(1.1+v*.93)*ss(0, 1, v)
    xyz[..., 0] += r*sin(u*pi/10)
    xyz[..., 1] -= r*cos(u*pi/10)
    xyz[..., 2] += r*.57*ss(4, 7, v)
    # 裾は後ろに広く扇を開く。山の間は布をたくし上げ、尖った小口を残す。
    rear = ss(2, 49, xyz[..., 1]) * ss(3, 5.9, v)
    xyz[..., 0] *= 1 + .29*rear
    xyz[..., 1] += 4.5*rear*cos(1.51*t+v*.45)
    xyz[..., 2] += rear*ss(5, 7, v)*(6-6*cos(1.53*t+.42*v))
    # 下端を巻き込み、奥へ続く暗い裏側を作る。
    inner = xyz[-1:] * [.92, .92, 1] + [0, 1, 2]
    a = np.linspace(0, 2*pi, xyz.shape[1])
    waist = np.stack([22*sin(a), 10-18*cos(a), np.full_like(a, 139)], -1)[None]
    inside = np.concatenate([inner, inner*.58 + waist*.42, waist])
    uv = np.stack([cos(u*pi/10), sin(u*pi/10), v], -1)
    it = np.repeat(uv[-1:], 3, axis=0)
    it[:, :, 2] = np.array([7.28, 8, 9])[:, None]
    p.add_grid(np.concatenate([xyz, inside])*U, np.concatenate([uv, it]),
               reverse=True, loop=True, pitch=.020)
    return p


def train_phase(u, v):
    # 背中心から左右へ開く折り山と、前身頃の斜めの返し。
    a = u*pi/10
    b = ss(.3, -.48, cos(a))
    flow = a*10 + 2.74*sin(1.45*v + .76*cos(a)) + .89*sin(4*a + v*.81)
    q = v + .29*sin(a) - .67*cos(a) - .65*sin(2*a)
    return b*flow + (1-b)*(a*10 + 2*sin(2*a) + 2.6*sin(q*1.46 + a))


def tails():
    p = surface('tails', 1024, FALL)
    # 二重の脇裾。縁の下へ潜るように断面を曲げ、上面から下の赤へ返す。
    for side in [-1, 1]:
        for low in [False, True]:
            line = ([(21, 10, 221, 10, 14), (29, 14, 186, 17, 24),
                     (41, 15, 167, 24, 28), (66, 15, 143, 21, 31),
                     (96, 14, 134, 21, 28), (123, 13, 124, 18, 22),
                     (136, 12, 105, 13, 16), (134, 5, 85, 7, 9),
                     (127, -8, 63, 4, 6), (135, -18, 45, 0, 0)]
                    if not low else
                    [(15, 18, 162, 9, 12), (26, 31, 127, 15, 24),
                     (39, 41, 97, 18, 26), (63, 56, 80, 16, 25),
                     (89, 67, 64, 15, 23), (104, 68, 47, 10, 17),
                     (104, 63, 28, 5, 10), (94, 59, 11, 0, 0)])
            # 弧に沿って等分する。狭い先端にも胴と同数の経線を回し、
            # 面の縦横比が極端にならないよう長手の分割をここで決める。
            path = spline(line, 10)
            c = path[:, :3]
            if side < 0:
                c[:, 0] += 4*sin(np.linspace(0, pi, len(c))) + 1
                c[:, 2] -= (5 if low else 20)*sin(np.linspace(0, pi, len(c)))
            n = unit(np.cross(np.gradient(c, axis=0), [0, 1, 0]))
            v, a = np.meshgrid(np.linspace(0, 1, len(c)), np.linspace(0, 2*pi, 33),
                               indexing='ij')
            dx = path[:, 3:4]*(1.08*cos(a) - .12*cos(2*a) + .12*cos(5*a+4*v)
                                - .09*sin(3*a-7*v))
            dy = path[:, 4:5]*(sin(a) + .52*cos(a) + .15*sin(3*a-5*v))
            xyz = c[:, None] + dx[..., None]*n[:, None] + dy[..., None]*[0, 1, 0]
            xyz[-1] = .36*xyz[-1] + .64*xyz[-2]
            uv = np.stack([cos(a), sin(a), v + (2 if low else 0)], -1)
            p.add_grid(xyz*[side, 1, 1]*U, uv, reverse=side > 0, loop=True, pitch=.060)
    return p


def crossing():
    p = surface('wrap', 396, ['chest', 'spine', 'hips'])
    # 肩からの巻布の下へ腰の布を差し込む。
    for k, line in enumerate([
        [(33, 11, 293, 2, 1), (50, 0, 296, 9, 4), (43, -19, 294, 11, 4),
         (22, -31, 281, 12, 4.5), (-2, -33, 268, 12, 4), (-23, -22, 258, 9, 4),
         (-28, -11, 251, 7, 3), (-19, 4, 244, 2, 2)],
        [(-16, -21, 258, 6, 3), (-1, -27, 248, 10, 4), (17, -26, 236, 14, 5),
         (32, -20, 222, 14, 5), (40, -10, 209, 11, 4), (39, 3, 203, 7, 3),
         (32, 14, 197, 3, 2)],
        [(-35, 2, 308, 6, 4), (-26, -20, 308, 10, 4), (-13, -30, 301, 10, 4),
         (6, -33, 295, 11, 4), (23, -28, 294, 9, 3), (35, -16, 296, 3, 2)]
    ]):
        sweep(p, line, ripple=.055, pitch=1.35, tag=2*k)
    return p


def frill():
    p = surface('ruff', 285, ['chest', 'spine', 'hips'])
    line = spline([(-22, -16, 247), (-14, -26, 251), (-2, -28, 244), (13, -29, 233),
                   (26, -26, 221), (37, -19, 211), (39, -7, 204)], 12)
    t, u = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 1, len(line)), indexing='ij')
    phase = u*pi*13 + .52*sin(u*13)
    length = 14 + 13*sin(pi*u) + 3.7*cos(phase+.8)
    x = line[:, 0] + (u-.48)*t*18
    z = line[:, 2] + 3 - t*length
    y = line[:, 1] - t*(7 + 4.4*cos(phase)) + 3*(1-t)
    # 正面から外へ反る裾と返し。
    outer = np.stack([x, y, z], -1)
    uv = np.stack([cos(phase), sin(phase), t], -1)
    p.add_grid(np.concatenate([outer, outer[::-1]+[0, 2, 0]])*U,
               np.concatenate([uv, uv[::-1]]), True, pitch=.005)
    return p


def sleeves():
    arm = surface('sleeve', 262, 'arm', True)
    sweep(arm, [(26, 1, 304, 8, 10), (38, 1, 301, 16, 18),
                (48, -3, 290, 17, 16), (57, -8, 284, 15, 16),
                (62, -11, 278, 17, 18), (70, -14, 273, 17, 17),
                (78, -18, 274, 12, 13), (83, -20, 278, 1, 1)],
          transform=bind_arm, ripple=.074)
    # 袖口は手首の後ろに納め、白いカフスが手前に重なる。
    hanging = surface('silk', 296, 'fore', True)
    sweep(hanging, [(94, -42, 308, 2, 2), (91, -33, 297, 10, 10),
                    (90, -22, 282, 18, 17), (88, -17, 266, 22, 25),
                    (93, -11, 249, 17, 23), (110, -5, 225, 13, 19),
                    (129, -4, 200, 14, 17), (140, -9, 173, 9, 13),
                    (145, -19, 139, 0, 0)], transform=bind_fore, ripple=.06)
    other = surface('drape', 220, ['arm', 'fore'])
    sweep(other, [(39, -3, 308, 1, 1), (44, 9, 300, 11, 15),
                  (43, 21, 275, 10, 17), (32, 39, 251, 13, 17),
                  (36, 59, 219, 15, 19), (57, 69, 198, 12, 15),
                  (62, 74, 189, 8, 12), (54, 77, 157, 0, 0)], ripple=.06)
    return [arm, hanging, other]


def glove():
    hand = Part('grip', voxel=.0022, tris=335, bone='hand', only='R', soft=.0014)

    def stroke(a, b, r, s, k=.003):
        hand.cone(bind_fore(a)*U, bind_fore(b)*U, U*r, U*s, k=k)

    stroke([87, -40, 294], [98, -54, 314], 5.4, 5)
    stroke([97, -53, 311], GRIP+[0, 4, -4], 5, 7)
    stroke(GRIP+[-4, 4, 3], GRIP+[4, 5, -4], 5, 5)
    t = unit(AXIS)
    w = unit(np.cross([0, 1, 0], t))
    n = np.cross(t, w)
    for i in range(4):
        c = GRIP + (i - 1.5) * 3.68 * t
        a, b, d, e = c + 6*w + 2*n, c + 5.5*w - 4*n, c - 1*w - 7*n, c - 6*w - 4*n
        stroke(a, b, 2.55, 2.35)
        stroke(b, d, 2.35, 2.05, .0016)
        stroke(d, e, 2.05, 1.65, .0014)
    stroke(GRIP - 4*t + 5*n, GRIP - 6*w + 2*n, 3, 2.9)
    stroke(GRIP - 6*w + 2*n, GRIP - 7*w + 4*t - n, 2.9, 2.1)
    cuff = surface('cuff', 197, 'fore', True)
    a, v = np.meshgrid(np.linspace(0, 2*pi, 57), [0, .24, .51, .78, 1, 1.02, .8, 0])
    axis = unit(np.array([-15, 20, -31]))
    side = unit(np.cross([0, 1, 0], axis))
    depth = np.cross(axis, side)
    r = 5.9 + 16.1*v**1.60 + .8*cos(6*a) + 2.3*v*cos(8*a)
    r[5:] -= 2
    d = 39*v + v**2 * (2*cos(8*a+.7) - 3*sin(a))
    xyz = GRIP + [-4, 6, -7] + d[..., None]*axis
    xyz += r[..., None]*(cos(a)[..., None]*side + sin(a)[..., None]*depth)
    cuff.add_grid(bind_fore(xyz)*U, np.stack([cos(8*a), sin(8*a), v], -1),
                  loop=True, pitch=.005)
    return [hand, cuff]


def wand():
    shaft = surface('staff', 320, 'tool', True)
    nails = surface('talons', 695, 'tool', True)
    # 持ち手を原点として一本の芯を通す。杖頭と石突きの両端は掌状に広げる。
    section = [(-64, 1, 1), (-58, 11, 6), (-50, 13, 8), (-38, 10, 7.6),
               (-20, 6.6, 6.3), (-5, 5.3, 5.3), (7, 5.3, 5.3),
               (22, 8.7, 8), (45, 8, 7.8), (57, 6.5, 6.3), (60, 6, 6),
               (66, 8.7, 8.4), (72, 10, 9.6), (76, 8, 8), (79, 8.6, 7.5),
               (89, 14, 8), (99, 20, 8), (103, 18, 7), (107, 4, 2)]
    sweep(shaft, [(*(GRIP + v*AXIS), r, d) for v, r, d in section],
          transform=bind_tool, ripple=.036, pitch=1.22)
    # 木の指が節で曲がり、それぞれ先端だけが黒い鉤爪に変わる。
    along = unit(AXIS)
    side = unit(np.cross([0, 1, 0], along))
    deep = np.cross(along, side)
    palm = GRIP + 96*AXIS
    for i, angle in enumerate([-54, -32, -12, 8, 29, 54]):
        j = i-2.5
        direction = cos(np.radians(angle))*along + sin(np.radians(angle))*side
        a = palm + j*6.6*side + (j*j*.64-3)*deep
        b = a + direction*(14 - 1.5*abs(j)) - deep*1.5
        c = b + direction*(13 - abs(j)) - deep*2
        tipdir = unit(direction - .76*side - .17*deep)
        d = c + 12*tipdir - deep*1.4
        end = d + 16*unit(tipdir - .87*side - .19*deep)
        sweep(nails, [(*(a - 4*along), 4.3, 4.2), (*a, 4.9, 4.4),
                      (*b, 3.95, 3.8), (*c, 4.05, 3.6), (*d, 2.9, 2.4), (*end, 0, 0)],
              transform=bind_tool, pitch=1.1, sides=14)
    for j in [-1.5, -.5, .5, 1.5]:
        a = GRIP - 50*AXIS + j*5.9*side
        b = a - 8*along + j*1.27*side
        c = b - 13*along + j*1.1*side - 2*deep
        end = c - (16 - 5*abs(j))*along - 5*deep - 1.7*side
        sweep(nails, [(*a, 4.5, 5.9), (*b, 4.3, 5.5), (*c, 3.9, 4.4), (*end, 0, 0)],
              transform=bind_tool, pitch=1.15, sides=12, tag=2)
    return [shaft, nails]


@lru_cache(maxsize=1)
def wardrobe():
    return {p.name: p for p in [gown(), train(), tails(), crossing(), frill(),
                                *sleeves(), *glove(), *head(), mane(), *wand()]}


def parts():
    return list(wardrobe().values())


def violet(t, back, sheen=1):
    # 明るい線は折り山の片側にだけ置く。
    broad = .33 + .24*cos(t+.49) + .10*cos(2*t+.8)
    top = ss(.81, .999, cos(t-.21))**2.1
    c = mix(rgb('shadow'), rgb('skin'), broad) + [.001, 0., .023]
    c = mix(c, rgb('rim'), top*sheen)
    c *= (1 - .16*back)[:, None]
    return c + back[:, None]*[.009, .031, .011]


def lining(t, strength):
    c = mix(rgb('wine'), rgb('red'), .50+.42*cos(t)+.11*cos(2*t+.1))
    return c*strength[:, None]


def fabric(part, x, y, z, a, b, v):
    back = ss(-12, 18, y)
    theta = np.arctan2(b, a)
    if part == 'gown':
        t = chevron(x, z)
        f = .50*(z + .24*x - .012*(x-15)**2)
        c = mix(violet(f, back, .80), violet(t, back, .65),
                ss(.14, -.66, b))
        c = mix(c, rgb((96, 27, 158)), ss(9.85, 10.2, v))
        return mix(c, lining(x*.16, .66-.13*back), ss(10.43, 10.75, v))
    if part == 'train':
        u = (theta*10/pi) % 20
        q = train_phase(u, v)
        c = violet(q, back, .60+.38*sin(q*.46+1.14*v+2*a)**2)
        # 主襞から分かれていく細い折り目。
        small = ss(.69, .995, cos(2*q+.74*sin(3*theta+v)))**2
        c = mix(c, rgb((76, 39, 117)), small*.36*ss(.04, .89, back))
        # 波打つ背裾の折り返し。谷に入った赤い裏絹の縁だけが光る。
        turn = ss(6.26, 7.06, v)*ss(.25, .88, back)*ss(.48, .95, -cos(1.53*q+.42*v))
        c = mix(c, lining(2*q+v, .75-.10*b), turn)
        # 斜めに落ちる前合わせと、片側に重なっていく折り返し。
        upper = (x + 28 - .63*(z-151))*.38
        lower = (z - .0045*(x-61)**2 + .17*(x-60) + 2.6*sin(.117*z+.055*x))*.27
        front = mix(violet(lower, back, .91), violet(upper, back, .89), ss(142, 164, z))
        c = mix(c, front, ss(.08, .50, a)*ss(-30, -8, x))
        lip = np.minimum(u, 20-u)
        opening = ss(3.76, 5.67, v)
        edge = lip - 2.14*opening
        c = mix(c, rgb((117, 41, 171)), .95*ss(.18, .01, abs(edge-.09))*ss(3, 4.8, v))
        red = lining(2.8*theta*10/pi + .3*v, .55 + .54*ss(4, 6, v))
        c = mix(c, red, ss(.08, -.05, edge)*ss(3.9, 4.2, v))
        return mix(c, red*.43, ss(7.03, 7.29, v))
    if part == 'tails':
        h = v % 2
        q = 5*theta + 1.55*sin(h*6) - 2.3*h
        c = violet(q, back, .93)
        cut = a + .22*b + .37*sin(8*h-1.2) + .13 + .16*(v>1.5) + .64*ss(.64, .91, h)
        red = lining(7*theta - 2*h, (1 - .32*back)*(.33+.65*ss(.04, .56, h)))
        c = mix(c, rgb((99, 34, 151)), .69*ss(.12, .03, abs(cut-.105)))
        red = mix(red, rgb((64, 0, 12)), .66*ss(.04, .37, h)*ss(.95, .71, h)
                  * ss(.68, 1, cos(12*h+3*theta)))
        return mix(c, red, ss(.041, -.033, cut))
    if part == 'wrap':
        q = 6.7*a + .86*sin(6*v)
        c = violet(q, back, .82)
        c = mix(c, rgb((118, 46, 173)), .92*ss(.79, .98, abs(a)))
        return c
    if part == 'sleeve':
        return violet(v*39 + .95*sin(3*theta+v*6), back, .70)
    if part in ('silk', 'drape'):
        cut = a + .60*sin(9*v - 2.6) + .17*b + .35
        if part == 'drape':
            cut = a + .48*cos(6*v) + .40*b + .50
        c = violet(5*theta + 3*sin(v*4), back, .72)
        red = lining(theta*6 - 3*v, .92 - .37*back)
        return mix(c, red, ss(.21, .08, cut)*ss(.03, .23, v))
    # 白いフリル
    c = mix(rgb((115, 125, 164)), rgb((255, 255, 255)), .53 + .44*a + .14*b)
    c = mix(c, rgb((100, 98, 134)), .39*ss(.28, 0, v))
    return mix(c, rgb('porcelain'), .62*ss(.88, .99, v))


def porcelain(x, y, z):
    x = abs(x-8)
    c = mix(rgb('porcelain'), rgb((128, 128, 163)),
            .67*ss(7, 14, x)+.55*ss(320, 315, z)+.36*ss(331, 336, z))
    # 眼窩の下縁と鼻梁の影。外眼角を持ち上げて黒地の奥に赤を残す。
    front = ss(-18, -23, y)
    c = mix(c, rgb((118, 120, 153)), .51*stripe(x, 2.2, .6, 1.15)
            * ss(322, 326, z)*ss(331, 328, z)*front)
    t = np.clip((x-1.6)/9.8, 0, 1)
    h = 329.3 + 4.1*t - .75*sin(t*pi)
    w = 2.12*sin(pi*t)**.84
    eye = stripe(z, h, w, .38)*ss(.0, .04, t)*ss(1, .97, t)*front
    shade = stripe(z, h, w+.65, 1)*ss(0, .3, t)*ss(1, .8, t)*front
    c = mix(c, rgb((81, 72, 104)), .82*shade)
    c = mix(c, rgb('black'), eye)
    c = mix(c, rgb((244, 0, 9)), ss(1.44, 1.02, np.hypot(x-6.1, z-330.35))*eye)
    c = mix(c, rgb((255, 179, 160)), ss(.63, .17, np.hypot(x-6.65, z-331.0))*eye)
    c = mix(c, rgb((84, 78, 119)), stripe(z, 323.6+.24*x, .25, .48)
            * ss(1.94, 1.28, x)*front)
    lip = stripe(z, 321.24-.08*x-.018*x*x, .39, .37)*ss(3.25, 2.25, x)
    return mix(c, rgb((93, 72, 106)), front*lip)


def paint(part, P, N, C, noise):
    x, y, z = P.T/U
    nz = N[:, 2]
    if part == 'mask':
        return porcelain(x, y, z)
    if part == 'cap':
        c = mix(rgb((31, 9, 49)), rgb((82, 14, 134)), ss(345, 354, z))
        ring = mix(rgb((136, 145, 178)), rgb((238, 238, 251)), .66 + .34*cos(.34*x))
        return mix(c, ring, ss(-8, 2, y)*ss(329, 331, z)*ss(338, 336, z))
    if part == 'diadem':
        r = np.hypot(x-8, z-344)
        spec = .38 + .55*nz + .22*sin(x*.44 + z*.6)
        c = mix(rgb((54, 55, 77)), rgb('silver'), spec)
        front = ss(-26, -29, y)
        c = mix(c, rgb((45, 45, 66)), stripe(r, 5.3, .65, .48)*front)
        c = mix(c, rgb('porcelain'), stripe(r, 6.35, .44, .45)*front)
        return mix(c, rgb('porcelain'), ss(2.4, .9, np.hypot(x-6, z-346))*front)
    if part == 'grip':
        dist = (P/U - HAND) @ FORE.T @ unit(AXIS)
        line = ss(.57, .01, abs((dist % 3.68)-1.84))
        return mix(rgb('ice'), rgb('porcelain'), .82+.32*nz-.48*line*ss(10, 7, abs(dist)))
    a, b, v = wardrobe()[part].at(P)
    if part == 'locks':
        grain = .06*sin(25*a+5*v)+.038*sin(43*a-9*v)+.058*sin(14*a-8*v)
        gloss = .57 + .51*nz + .20*cos(5*a-2*v) + .30*ss(.31, .06, abs(a-.52)) + grain
        gloss -= .19*ss(.15, .03, abs(a+.41-.16*sin(9*v)))
        c = mix(rgb((86, 103, 144)), rgb('porcelain'), gloss)
        return c * (.78 + .22*ss(.0, .12, v))[:, None]
    if part in ('staff', 'talons'):
        angle = np.arctan2(b, a)
        grain = cos(10*angle+.50*sin(v*9))
        c = mix(rgb((123, 74, 35)), rgb('wood'),
                .53 + .34*nz + .18*grain + .06*cos(21*angle+5*v))
        c = mix(c, rgb((255, 236, 174)), .5*ss(.73, 1, grain))
        if part == 'staff':
            h = ((P/U - HAND) @ TOOL.T @ AXIS) / (AXIS @ AXIS)
            for edge in (59, 77):
                c = mix(c, rgb((74, 36, 13)), stripe(h, edge, 1.01, .59))
                c = mix(c, rgb((255, 237, 178)), stripe(h, edge+1.65, .64, .61))
            return c
        tip = np.where(v > 1.5, ss(2.25, 2.36, v), ss(.57, .62, v))
        nail = mix(rgb('claw'), rgb((93, 64, 51)), .25+.45*nz+.11*grain)
        nail = mix(nail, rgb((207, 161, 120)), .71*ss(.23, .02, abs(a-.48))*ss(-.1, .8, nz))
        c = mix(c, rgb((99, 59, 32)), stripe(v, .37, .017, .018))
        return mix(c, nail, tip)
    return fabric(part, x, y, z, a, b, v)


def detail(part, HP, HN, Scales, noise):
    rough = {'diadem': .32, 'mask': .51, 'locks': .57, 'staff': .54, 'talons': .42}.get(part, .82)

    def surface_detail(q):
        a = np.zeros(len(q))
        return a, a+1, a+.5, a+rough
    return surface_detail
