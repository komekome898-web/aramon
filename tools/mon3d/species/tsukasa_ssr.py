"""都華咲・西。内巻きの金髪、縄編みのカーディガンと格子のリボン、赤茶の小悪魔の翼。"""
import numpy as np
import human as H
from pixie import Profile, lock
from sculpt import Part, Blade, rot, smoothstep as ss

NAME = 'tsukasa_ssr'
MOTION = 'paw'
CRISP = True
EXTRA = {'bound': 1.55, 'glow': .34, 'dim': .57}
# 非対称なポーズでは布の陰を生地ごとに描き、共通の遮蔽色は薄くする。
SHADE = (.96, .94, .92)
PALETTE = {
    'skin': (240, 203, 185), 'blush': (224, 136, 124),
    'hair': (231, 193, 99), 'honey': (164, 106, 43), 'gold': (255, 232, 153),
    'wool': (209, 181, 126), 'wheat': (245, 218, 160), 'tan': (128, 86, 50),
    'button': (157, 110, 55), 'shirt': (244, 244, 238), 'shade': (167, 161, 154),
    'check': (63, 84, 105), 'navy': (28, 40, 54), 'stripe': (146, 170, 179),
    'socks': (230, 231, 228),
    'rib': (141, 69, 67), 'russet': (89, 35, 34), 'rose': (185, 105, 100),
    'out': (146, 82, 80), 'in': (119, 49, 46), 'tail': (88, 50, 46),
}
TEXEL = {'head': 3.9, 'hair': 1.36, 'fringe': 1.5, 'shirt': 1.25,
         'bow': 2.05, 'cardigan': 1.55, 'skirt': .93, 'leg': .79, 'legR': .79,
         'sleeve': 1.15, 'sleeveR': 1.15, 'hand': 1.45, 'handR': 1.45,
         'wing': .88, 'membrane': .89, 'tail': .79}
col, mix = H.mixer(PALETTE)


def rgb(r, g, b):
    return np.array((r, g, b)) / 255.


def band(x, w, aa=.0015):
    return ss(w+aa, w-aa, np.abs(x))


# 袖を肘で折り返し、手の甲を上に向ける。左手を少し高く構える。
SHOULDER = (.146, .009, 1.613)
HIP, KNEE = (.085, .013, 1.032), (.086, -.024, .645)
ANKLE_L, ANKLE_R = (.161, .167, .111), (-.042, -.039, .107)
# 靴下の上端とスカートの裾を同じひざ位置から割り出し、布を重ねる。
CUFF = KNEE[2] + .048
HEM = KNEE[2] - .102


def foot_offset(left):
    x, y, _ = ANKLE_L if left else ANKLE_R
    return abs(x)-.052, y-.021


def joints(left):
    dz = .047 if left else -.047
    return np.array([SHOULDER, (.284 if left else .278, -.127, 1.552+dz*1.04),
                     (.275 if left else .269, -.265, 1.736+dz),
                     (.260 if left else .254, -.316, 1.777+dz)])


# 根元から翼端へ。翼骨と膜で輪郭を共有する。
ROOT = (.052, .128, 1.529)
HINGE = (.140, .160, 1.601)
TIP = (.151, .190, 1.729)
UPPER = [TIP, (.148, .178, 1.665), HINGE, (.109, .148, 1.558), ROOT]
INNER = [ROOT, (.056, .137, 1.510), (.053, .140, 1.482)]
RIB2 = [TIP, (.158, .218, 1.641), (.153, .256, 1.511), (.138, .282, 1.410)]
RIB1 = [TIP, (.193, .216, 1.612), (.222, .264, 1.483), (.230, .312, 1.325)]
OUTER = [TIP, (.228, .223, 1.619), (.312, .279, 1.437), (.332, .340, 1.161)]
WING = ['chest', 'wingA', 'wingB', 'wing1', 'wing2']
TAIL = [(0, .109, 1.095), (.083, .211, .998), (.197, .306, .842),
        (.309, .366, .797), (.380, .393, .868)]

BONES = {
    'hips': (None, (0, .013, 1.025), (0, .013, 1.132)),
    'spine': ('hips', (0, .013, 1.127), (0, .013, 1.360)),
    'chest': ('spine', (0, .013, 1.360), (0, .010, 1.620)),
    'neck': ('chest', (0, .010, 1.627), (0, .003, 1.714)),
    'head': ('neck', (0, .003, 1.716), (0, 0, 1.954)),
    'thighL': ('hips', HIP, KNEE), 'shinL': ('thighL', KNEE, ANKLE_L),
    'footL': ('shinL', ANKLE_L, (.174, .031, .035)),
    'shinR': ('thighR', (-KNEE[0], *KNEE[1:]), ANKLE_R),
    'footR': ('shinR', ANKLE_R, (-.051, -.168, .035)),
    'hair1': ('head', (0, .127, 1.823), (0, .116, 1.715)),
    'skirtL': ('hips', (.049, .002, 1.066), (.216, .115, HEM)),
    'wingAL': ('chest', ROOT, HINGE), 'wingBL': ('wingAL', HINGE, TIP),
    'wing1L': ('wingBL', TIP, OUTER[-1]), 'wing2L': ('wingBL', TIP, RIB1[-1]),
    **{f'tail{i+1}': ('hips' if not i else f'tail{i}', a, b)
       for i, (a, b) in enumerate(zip(TAIL, TAIL[1:]))}
}
for side in 'LR':
    shoulder, elbow, wrist, hand_tip = joints(side == 'L')
    sx = np.array([1 if side == 'L' else -1, 1, 1])
    BONES.update({
        'clav'+side: ('chest', (.042*sx[0], .010, 1.617), shoulder*sx),
        'arm'+side: ('clav'+side, shoulder*sx, elbow*sx),
        'fore'+side: ('arm'+side, elbow*sx, wrist*sx),
        'hand'+side: ('fore'+side, wrist*sx, hand_tip*sx)
    })

HEAD_XF = ((0, 0, 1.716), (.963, .978, 1.))
BONE_XF = {'head': HEAD_XF, 'hair1': HEAD_XF}
BONE_R = {**H.BONE_R, 'hips': .114, 'spine': .127, 'chest': .117,
          'clav': .074, 'arm': .084, 'fore': .078, 'hand': .050, 'skirt': .092,
          'thigh': .092, 'shin': .076, 'hair1': .083, 'wingA': .090, 'wingB': .081}


def sock_center(left, z):
    dx, dy = foot_offset(left)
    cx = [.052+dx, .116, .094, .081] if left else [.052+dx, .047, .062, .081]
    cy = [.020+dy, .010+.69*dy, -.009+.34*dy, -.025]
    h = [.120, .305, .465, KNEE[2]]
    return np.interp(z, h, cx), np.interp(z, h, cy)


def leg(left):
    # つま先からひざ上まで続く白い靴下。上は格子の裏地で隠す。
    p = Part('leg' if left else 'legR', voxel=.0043, tris=466, only=True if left else 'R')
    p.bones = ['hips', 'thigh', 'shin', 'foot']
    z, w, d = np.array([
        (.043, .039, .041), (.092, .039, .045), (.141, .042, .046),
        (.168, .051, .053), (.224, .056, .059), (.309, .061, .066),
        (.395, .063, .068), (.473, .063, .068), (.535, .060, .064),
        (.574, .056, .060), (.584, .059, .063), (.607, .059, .062),
        (.665, .058, .062), (CUFF, .056, .060), (.707, .053, .057),
        (.811, .057, .061), (.956, .059, .061), (1.06, .051, .054)
    ]).T
    x, y = sock_center(left, z)
    p.add(Profile(np.column_stack((z, x, y, w, d))), mat='socks')
    dx, dy = foot_offset(left)
    p.ball((.052+dx, .010+dy, .061), (.043, .056, .060), k=.013, mat='socks')
    p.ball((.057+dx, -.044+dy, .052), (.046, .095, .046), rot(10, 0, 6), k=.016, mat='socks')
    p.ball((.066+dx, -.110+dy, .037), (.047, .052, .035), k=.016, mat='socks')
    return p


BUTTONS = [(1.432, -.111), (1.320, -.106), (1.208, -.113), (1.110, -.116)]


def cardigan():
    p = Part('cardigan', voxel=.0045, tris=922, soft=.0015)
    p.bones = ['hips', 'spine', 'chest', 'clav', 'neck']
    p.add(Profile([
        (1.078, 0, .013, .177, .114), (1.088, 0, .013, .192, .126),
        (1.124, 0, .013, .189, .125), (1.138, 0, .013, .198, .127),
        (1.162, 0, .011, .205, .127), (1.202, 0, .011, .188, .117),
        (1.250, 0, .010, .172, .111), (1.355, 0, .010, .169, .113),
        (1.452, 0, .009, .173, .118), (1.530, 0, .009, .182, .121),
        (1.602, 0, .010, .187, .107), (1.642, 0, .012, .162, .086),
        (1.667, 0, .011, .087, .075), (1.677, 0, .011, .056, .053)
    ]), mat='wool')
    p.cone((.070, .011, 1.611), SHOULDER, .061, .066, k=.019, mat='wool', mirror=True)
    p.chain([(0, y+.003, z, .012) for z, y in BUTTONS] + [(0, -.101, 1.093, .011)],
            k=.003, n=3, mat='wool')
    for z, y in BUTTONS:
        p.ball((0, y-.009, z), (.0125, .006, .0125), k=.001, mat='button')
    return p


def shirt():
    p = Part('shirt', voxel=.0030, tris=292, soft=.001)
    p.bones = ['chest', 'neck']
    p.chain([(0, .007, 1.632, .050), (0, .005, 1.683, .045),
             (0, -.006, 1.744, .045)], k=.012, n=3, mat='shirt')
    # 後ろの台襟と、リボンの上に落ちる白い三角の襟。
    p.add(Profile([
        (1.624, 0, .013, .056, .051), (1.655, 0, .018, .079, .074),
        (1.683, 0, .019, .070, .066), (1.691, 0, .017, .056, .058)
    ]), k=.004, mat='shirt')
    lock(p, [(.048, -.029, 1.683, .018, .010), (.061, -.074, 1.653, .022, .010),
             (.075, -.101, 1.620, .035, .010), (.111, -.105, 1.603, .003, .003)],
         (.19, -1, .67), 'shirt')
    return p


def bow():
    p = Part('bow', voxel=.0027, tris=336, bone='chest')
    lock(p, [(.065, -.081, 1.622, .013, .008), (.044, -.109, 1.596, .016, .008),
             (.007, -.129, 1.566, .011, .007)], (.35, -1, 0), 'check')
    # ひと結びした中心から、折り目のある二枚の幅広の布が下がる。
    lock(p, [(.006, -.130, 1.560, .014, .011), (.047, -.138, 1.530, .038, .014),
             (.075, -.132, 1.483, .052, .009)], (.25, -1, 0), 'check')
    p.ball((0, -.141, 1.564), (.023, .019, .020), mat='check', k=.002)
    return p


def sleeve(left):
    p = Part('sleeve' if left else 'sleeveR', voxel=.0042, tris=458, only=True if left else 'R')
    p.bones = ['clav', 'arm', 'fore', 'hand']
    a, b, c, d = joints(left)
    p.chain([(*a, .070), (*(.62*a+.38*b), .078), (*(.26*a+.74*b), .081),
             (*b, .078)], k=.009, n=4, mat='wool')
    p.chain([(*b, .074), (*(.72*b+.28*c + [.014, 0, .003]), .070),
             (*(.44*b+.56*c), .062), (*(.32*b+.68*c), .062),
             (*(.24*b+.76*c), .053)], n=3, k=.009, mat='wool')
    p.add(Blade(.30*b+.70*c, c+.30*(d-c), .054, .049, .047, .026,
                (0, -1, -.45)), k=.006, mat='wool')
    return p


def hand(left):
    p = Part('hand' if left else 'handR', voxel=.0021, tris=236, only=True if left else 'R')
    p.bones = ['fore', 'hand']
    wrist = joints(left)[2]
    p.ball(wrist + [-.004, -.020, .018], (.041, .035, .031), rot(16, 0, 0))
    for i, dx in enumerate([-.032, -.012, .008, .027]):
        h = [.036, .040, .036, .031][i]
        p.chain([(*(wrist+[dx, -.033, h-.009]), .011),
                 (*(wrist+[dx-.002, -.052, h]), .011),
                 (*(wrist+[dx-.004, -.067, h-.016]), .010),
                 (*(wrist+[dx-.006, -.067, h-.035]), .008)], n=2, k=.003)
    p.cone(wrist+[-.033, -.016, .010], wrist+[-.041, -.047, .013],
           .014, .012, k=.005)
    return p


def pleat_coordinates(x, y, z):
    f = np.clip((1.113-z)/(1.113-HEM), 0., 1.)
    arc = f*(1-f)
    waist = ss(.169, .0, f)
    u = x/(.168+.079*f+.024*arc-.012*waist)
    v = (.010-.028*f-y)/(.107+.112*f+.069*arc-.012*waist)
    a = np.arctan2(u, v)
    pleat = a*9/np.pi + (.023+.044*f)*np.sin(4*a) + .021*np.sin(7*a)
    return u, v, a, f, abs(pleat % 1-.5)


def hem_height(a):
    return HEM - .009*np.cos(a) - .006*np.cos(3*a) + .004*np.cos(5*a)


class Pleats:
    """ひざ下までゆったり広がる箱ひだ。表と裏をつないで裾を折り返す。"""
    def bounds(self):
        return np.array([-.28, -.274, HEM-.035]), np.array([.29, .25, 1.13])

    def dist(self, x, y, z):
        u, v, a, f, crease = pleat_coordinates(x, y, z)
        fold = ss(.035, .264, crease)
        r = (np.hypot(u, v)-1)*(.135+.114*f) + (.003+.014*f)*(1-fold)
        thickness = .017 + .003*ss(.72, .98, f)
        hem = hem_height(a) - .006*fold
        return np.maximum.reduce(np.broadcast_arrays(r, -r-thickness, z-1.114, hem-z))


def skirt():
    p = Part('skirt', voxel=.00445, tris=926)
    # 前はひざに沿い、後ろは裾の骨で揺れる。左右2対に絞り、中央の継ぎ目をそろえる。
    p.bones = ['skirt', 'thigh']
    p.add(Pleats(), mat='check')
    return p


def face():
    p = Part('head', voxel=.0024, tris=530, bone='head')
    p.add(Profile([
        (1.704, 0, -.058, .006, .006), (1.709, 0, -.055, .022, .033),
        (1.727, 0, -.040, .053, .066), (1.748, 0, -.030, .080, .090),
        (1.774, 0, -.024, .099, .106), (1.803, 0, -.018, .111, .114),
        (1.847, 0, -.009, .119, .122), (1.904, 0, -.002, .110, .109),
        (1.950, 0, .000, .073, .073), (1.965, 0, .001, .024, .025)
    ]))
    p.ball((0, -.130, 1.773), (.011, .004, .013), k=.013)
    return p


def bob():
    p = Part('hair', voxel=.00325, tris=1064)
    p.bones = ['head', 'hair1']
    p.add(Profile([
        (1.701, 0, .051, .044, .048), (1.709, 0, .046, .089, .081),
        (1.740, 0, .026, .122, .121), (1.784, 0, .014, .144, .143),
        (1.843, 0, .009, .149, .153), (1.904, 0, .007, .138, .146),
        (1.957, 0, .005, .110, .117), (1.994, 0, .005, .067, .072),
        (2.006, 0, .005, .026, .029), (2.008, 0, .005, .004, .005)
    ]), mat='hair')
    p.ball((0, -.156, 1.748), (.142, .167, .178), k=.003, cut=True)
    # 耳の前を通る束を頬の先まで内側に巻く
    lock(p, [(.076, -.063, 1.944, .032, .013), (.105, -.096, 1.876, .038, .019),
             (.118, -.088, 1.803, .029, .018), (.099, -.079, 1.743, .021, .014),
             (.067, -.052, 1.694, .002, .002)], (.63, -.78, 0))
    lock(p, [(.100, -.040, 1.930, .041, .017), (.135, -.050, 1.841, .049, .019),
             (.133, -.047, 1.777, .042, .016), (.111, -.041, 1.723, .022, .011),
             (.081, -.027, 1.699, .002, .002)], (1, -.42, 0))
    lock(p, [(.108, -.050, 1.843, .025, .018), (.113, -.059, 1.779, .026, .014),
             (.092, -.058, 1.739, .018, .010), (.057, -.048, 1.703, .002, .002)],
         (.63, -.77, 0))
    for ang, end in [(91, 1.711), (113, 1.695), (137, 1.702), (157, 1.697), (173, 1.692)]:
        a = np.radians(ang)
        nx, ny = np.sin(a), -np.cos(a)
        lock(p, [(nx*r, y+ny*r, z, w, h) for r, y, z, w, h in [
            (.124, .007, 1.904, .042, .017), (.139, .010, 1.831, .048, .016),
            (.130, .014, 1.770, .043, .017), (.110, .020, 1.729, .024, .013),
            (.080, .022, end, .003, .003)]], (nx, ny, 0))
    return p


# つむじから斜めに落ちる前髪。左右で束の長さと分け目をずらす。
BANGS = [
    (-.067, -.091, -.089, 1.812, .023, .000),
    (-.054, -.055, -.024, 1.833, .031, .002),
    (.031, .079, .095, 1.823, .032, .001),
    (.010, .040, .047, 1.849, .028, .001),
    (-.012, .017, .007, 1.820, .029, .005),
    (-.027, -.017, -.002, 1.816, .037, .010),
]


def fringe():
    p = Part('fringe', voxel=.00245, tris=460, only=True, bone='head')
    for x0, xm, xt, end, width, lift in BANGS:
        lock(p, [(x0*.65, -.046, 1.994, width*.50, .008),
                 (x0, -.103 + 2.9*x0*x0, 1.965, width*.78, .009),
                 (xm, -.139 + 3.0*xm*xm-lift, 1.901, width, .015),
                 (.63*xm+.37*xt, -.147+3.0*xm*xm-lift, end+.045, width*.68, .014),
                 (.27*xm+.73*xt, -.149+3.0*xt*xt-lift, end+.012, width*.33, .008),
                 (xt, -.144+3.0*xt*xt-lift, end, .004, .003)],
             (xm*5.7, -1, .09), mirror=False)
    return p


def wings():
    p = Part('wing', voxel=.0035, tris=766, soft=.002)
    p.bones = WING
    # 付け根は幅広く、最外側の骨は細い先端まで連続させる。
    def spar(line, radii):
        lock(p, [(*a, r, r*.98) for a, r in zip(line, radii)], (.35, -1, 0), 'rib', k=.0025)
    spar(UPPER, [.012, .014, .016, .018, .021])
    p.ball((.067, .127, 1.509), (.030, .024, .035), k=.008, mat='rib', mirror=True)
    spar([ROOT, (.058, .139, 1.506), INNER[-1]], [.020, .019, .011])
    spar(RIB2, [.012, .0105, .0095, .004])
    spar(RIB1, [.012, .0105, .0095, .004])
    spar(OUTER, [.012, .012, .009, .003])
    return p


def sheets():
    common = dict(name='membrane', out='out', inn='in', facing=(0, 1, 0), bones=WING)
    return [dict(a=OUTER, b=RIB1, top=None, res=(8, 5), scallop=.170, sag=.015, **common),
            dict(a=RIB1, b=RIB2, top=None, res=(8, 5), scallop=.179, sag=.014, **common),
            dict(a=RIB2, b=INNER, top=UPPER, res=(7, 5), scallop=.205, sag=.010, **common)]


class Spade:
    """尾先。中心の稜線から外縁へ薄くし、付け根には二つの丸い返しを残す。"""
    def __init__(self):
        self.center = np.array([.374, .393, .848])
        self.axis = np.array([.400, .156, .903])
        self.side = np.array([.867, .258, -.429])
        self.normal = np.cross(self.axis, self.side)

    def bounds(self):
        return self.center-.065, self.center+.113

    def dist(self, x, y, z):
        def dot(v):
            return ((x-self.center[0])*v[0] + (y-self.center[1])*v[1]
                    + (z-self.center[2])*v[2])
        u, v, h = abs(dot(self.side)), dot(self.axis), abs(dot(self.normal))
        notch = np.hypot(u-.022, v-.007)-.023
        t = np.clip((v-.007)/.105, 0., 1.)
        edge = u-.045*(1-t)**1.16
        outline = np.where(v < .007, notch, np.maximum(edge, v-.105))
        return np.maximum(outline, h+.27*outline-.006*(1-t)-.002)


def tail():
    p = Part('tail', voxel=.0032, tris=406, only=True)
    p.bones = ['tail1', 'tail2', 'tail3', 'tail4']
    p.chain([(*TAIL[0], .021), (.031, .176, 1.061, .020), (*TAIL[1], .018),
             (.149, .270, .899, .015), (*TAIL[2], .014), (.253, .342, .800, .013),
             (*TAIL[3], .013), (.349, .383, .818, .011), (.369, .391, .843, .011)],
            n=4, k=.002, mat='tail')
    p.add(Spade(), k=.004, mat='tail')
    return p


def parts():
    head = [face(), bob(), fringe()]
    for part in head:
        part.xf = HEAD_XF
    return [leg(True), leg(False), skirt(), cardigan(), shirt(), bow(),
            sleeve(True), sleeve(False), hand(True), hand(False), *head, wings(), tail()]


def stocking_angle(part, P):
    x, y, z = P.T
    cx, cy = sock_center(part == 'leg', z)
    return np.arctan2(x-cx, cy-y)


def sock_folds(part, P):
    z = P[:, 2]
    a = stocking_angle(part, P)
    phase = z*16.7 + .35*np.cos(a+z*10) - .19*np.cos(a*2-z*13)
    phase += .115*np.sin(z*58+a) + .079*np.cos(3*a-19*z)
    if part == 'legR':
        phase += .28 + .13*np.cos(2*a+11*z)
    depth = ss(.14, .190, z)*ss(.563, .484, z)
    return depth * (np.sin(phase*2*np.pi) + .35*np.cos(phase*4*np.pi+.48))


def wrinkles(P):
    x, y, z = P.T
    a = np.arctan2(abs(x), .012-y)
    side = ss(.35, 1.30, a)*ss(2.86, 1.92, a)
    roll = z + .054*np.sin(3*a+z*8) + .014*np.cos(5*a-12*z)
    # 翼の真下からゴム編みに向け、生地を斜めに寄せる。
    drape = z - 1.202 - .149*(a-np.pi)**2
    back = ss(2.03, 2.59, a)
    fold = .005*band(drape, .017, .030)-.004*band(drape-.038, .009, .023)
    return back*fold + side*ss(1.098, 1.17, z)*ss(1.54, 1.25, z)*(
        .005*np.sin(roll*69)+.003*np.sin(z*51 + a*9)+.003*np.cos(a*16-z*22))


def hair_flow(P):
    x, y, z = P.T
    a = np.arctan2(abs(x), .008-y)
    return a*5.03 + .24*np.sin(3.6*a+z*6) + .47*np.cos(1.8*a-13*z) + .081*np.sin(10*a)


def displace(part, P, N):
    z = P[:, 2]
    if part.startswith('leg'):
        return .0031*sock_folds(part, P)
    if part == 'cardigan':
        return 1.10*wrinkles(P)
    if part.startswith('sleeve'):
        a, v, rib = knitting(part, P)
        folds = np.sin(v*83+1.9*np.cos(a*23))+.67*np.sin(v*136-1.3*np.sin(a*48))
        return .00155*folds*(1-rib)*ss(.18, .05, abs(v))
    if part == 'hair':
        t = hair_flow(P)
        return (-.0022*band(t % 1-.5, .069, .073) + .001*np.sin(t*6.28))*ss(2.0, 1.9, z)
    return np.zeros(len(P))


def expression(P, N):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    front = ss(-.045, -.088, y)
    c = mix(col['skin'], rgb(181, 105, 86), .16*ss(1.809, 1.867, z)+.32*ss(.10, -.82, N[:, 2]))
    c = mix(c, rgb(166, 90, 59), .29*ss(.065, .101, x)+.08*ss(.015, .002, x)*ss(1.779, 1.812, z))
    c = mix(c, col['blush'], .49*ss(.037, .008, np.hypot(x-.071, (z-1.779)*1.37))*front)
    # 上まぶたにかかる深い青緑の虹彩。目尻のまつげと小さな照り返し。
    u = (x-.049)/.0316
    f = z-1.803+.0047*u
    lid = .0147 - .011*u**2 - .0017*u**4
    low = -.0144+.014*u**2
    lash = rgb(67, 41, 35)
    visible = ss(-.001, .001, f-low)*ss(.001, -.001, f-lid)*front
    c = mix(c, rgb(184, 109, 95), .34*band(f-lid-.005, .007, .006)*band(u, .94, .35)*front)
    c = mix(c, mix(rgb(247, 239, 220), rgb(181, 153, 145), .57*ss(-.007, .013, f)), visible)
    s, t = (x-.047)/.0189, (z-1.804)/.0193
    r = np.hypot(s, t)
    iris = mix(rgb(25, 72, 69), rgb(74, 172, 152), ss(.43, -.76, t))
    iris = mix(iris, rgb(14, 43, 48), ss(.76, .98, r)*.89)
    iris = mix(iris, rgb(10, 25, 32), ss(.535, .38, np.hypot(s, t*.82)))
    iris = mix(iris, rgb(163, 220, 195), .67*band(r-.67, .075, .09)*ss(-.21, -.55, t))
    iris = mix(iris, rgb(254, 252, 224), ss(.259, .118, np.hypot(s+.31, t-.18)))
    iris = mix(iris, rgb(186, 231, 217), ss(.16, .04, np.hypot(s-.44, t+.37)))
    c = mix(c, iris, ss(1.07, .94, r)*visible)
    c = mix(c, rgb(125, 70, 57), .65*band(f-low, .0011)*band(u, .92, .14)*front)
    c = mix(c, lash, band(f-lid, .0019+.0012*ss(-.96, .6, u), .0011)*band(u, 1.04, .12)*front)
    c = mix(c, lash, band(f-.002-.006*(u-1), .003*ss(1.27, .94, u), .001)
            *ss(.78, .96, u)*ss(1.26, 1.14, u)*front)
    c = mix(c, rgb(113, 63, 43), .41*band(f-lid-.008, .001)*band(u, .86, .14)*front)
    c = mix(c, rgb(137, 92, 56), .73*band(z-1.843+.006*u*u+.003*u, .002)*band(u, .91, .18)*front)
    # 鼻先に落ちる影と小さな口。唇の中央だけに光を残す。
    c = mix(c, rgb(177, 100, 82), .30*ss(.008, .002, np.hypot(x*.89, 1.6*(z-1.767)))*front)
    smile = z - 1.747 - 11*x*x
    c = mix(c, rgb(215, 120, 111), .33*band(smile+.002, .005, .004)*band(x, .017, .005)*front)
    c = mix(c, rgb(151, 70, 62), .78*band(smile, .0014, .0014)*band(x, .0195, .004)*front)
    return mix(c, rgb(255, 223, 205), .78*band(smile+.006, .0015)*band(x, .009, .003)*front)


def hair_colour(part, P, N):
    x, y, z = P.T
    if part == 'fringe':
        t = (x + .025*ss(1.82, 1.96, z) + x*(z-1.84)*3.15 + .009*np.sin(x*54-z*16))/.039
    else:
        t = hair_flow(P)
    depth = band(t % 1-.5, .066, .088)
    fine = .5+.5*np.cos(2*np.pi*t*3 + .4*np.sin(33*z+t))
    down = ss(1.866, 1.696, z)
    shade = ss(.04, -.78, N[:, 2])
    fade = ss(2.003, 1.930, z)
    c = mix(col['hair'], col['gold'], .36*ss(1.780, 1.982, z))
    c = mix(c, col['honey'], .58*down+.56*shade+.10*fine*fade)
    c = mix(c, rgb(105, 58, 31), (.33+.33*down)*fade*depth)
    shine = band(z-1.916+.011*np.sin(t*.77), .030, .027)
    c = mix(c, col['gold'], (.10+.10*fine+.20*shine)*band(t % 1-.32, .16, .12)*fade)
    # 後ろ髪には肩に向かう細い束ごとに、明るい面と細い溝をつける。
    back = ss(-.026, .066, y)
    c = mix(c, rgb(249, 229, 179), .59*back*(1-.47*shade)*ss(1.700, 1.840, z))
    c = mix(c, rgb(116, 63, 32), .49*band(t % 1-.53, .048, .072)*fade*(.52+down))
    c = mix(c, rgb(158, 103, 39), .28*ss(1.976, 1.822, z)*(1-back))
    c = mix(c, rgb(245, 215, 157), .32*back*ss(1.728, 1.764, z)*ss(1.852, 1.773, z)*(1-depth))
    c = mix(c, rgb(129, 80, 42), .21*fade*band(t % 1-.51, .11, .13)*back)
    glint = band(t % 1-.32, .051, .078)*band(z-1.843+.018*np.sin(3*t), .061, .072)
    c = mix(c, rgb(254, 231, 177), .36*glint*back)
    # つむじから外側に広がる束に沿って柔らかい明暗をつける。
    c = mix(c, rgb(155, 102, 48), .30*ss(1.83, 1.96, z)*band(t % 1-.5, .16, .19)*fade)
    return mix(c, rgb(112, 65, 30), .56*ss(-.42, -.88, N[:, 2])*ss(1.852, 1.751, z))


def check(u, v, scale):
    a, b = abs(u/scale % 1-.5), abs(v/scale % 1-.5)
    c = mix(col['check'], col['navy'], .39*ss(.29, .41, a)+.37*ss(.30, .41, b))
    return mix(c, col['stripe'], .89*ss(.144, .064, np.minimum(a, b)))


def knitting(part, P):
    x, y, z = P.T
    if part == 'cardigan':
        a = np.arctan2(abs(x)*.73, .010-y)
        u = a*.147
        v = z + .007*np.cos(a*3+z*11)
        rib = ss(1.146, 1.137, z+.003*np.cos(4*a)) + ss(1.648, 1.661, z)
    else:
        shoulder, elbow, wrist, _ = joints(part == 'sleeve')
        d, e = wrist-elbow, elbow-shoulder
        d, e = d/np.linalg.norm(d), e/np.linalg.norm(e)
        off = P-elbow
        up = off@d
        fore = (up > -off@e)
        normal = np.cross(d, e)
        normal /= np.linalg.norm(normal)
        u = .066*np.arctan2(off@normal, np.where(fore, off@np.cross(normal, d), off@np.cross(normal, e)))
        v = np.where(fore, up, off@e)
        rib = ss(.149, .156, up)*fore
    return u, v, np.clip(rib, 0, 1)


def yarn(part, P):
    u, v, rib = knitting(part, P)
    # 平編みのV字、裾のゴム編み、左右の縄編みを一枚の布の上に重ねる。
    row = v/.0115 + 1.15*abs(u/.0118 % 1-.5)
    stitch = .5+.5*np.cos(row*2*np.pi)
    ridge = .5+.5*np.cos(u*2*np.pi/.0138)
    loop = (u-.112) % .194 - .097
    if part == 'cardigan':
        loop = np.minimum(abs(u-.089), abs(u-.361))
    r = .011*np.sin(v*2*np.pi/.106)
    braid = band(abs(loop)-abs(r), .0055, .004)
    border = band(abs(loop)-.021, .002, .0018)
    return (.35*stitch+.24*ridge+.71*braid-.44*border)*(1-rib)+1.10*ridge*rib


def wool(part, P, N):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    k = yarn(part, P)
    c = mix(col['wool'], col['wheat'], np.maximum(0, (k-.34)*.54))
    c = mix(c, col['tan'], (.34-k)*.76+.46*ss(0, -.93, N[:, 2]))
    if part == 'cardigan':
        front = ss(.0, -.068, y)
        v = z-1.432
        opening = x-.021-.36*np.maximum(0, v)
        seam = band(opening, .003, .0016)*front
        c = mix(c, col['wheat'], .25*ss(.001, -.003, opening)*front)
        c = mix(c, col['tan'], .83*seam)
        bib = ss(.002, -.002, opening+.021)*front*ss(.002, .009, v)
        collar = ss(.060, .026, x)*ss(1.557, 1.645, z)
        c = mix(c, mix(col['shirt'], rgb(193, 159, 139), .78*collar), bib)
        c = mix(c, col['tan'], .47*band(z-1.137+.003*np.cos(35*x), .002, .003))
        for height, _ in BUTTONS:
            r = np.hypot(x, z-height)
            b = mix(col['button'], rgb(102, 69, 34), .6*band(r-.009, .001)+.7*band(r-.003, .001))
            c = mix(c, b, ss(.014, .011, r)*front)
        # 脇に寄ったしわと、翼の付け根から落ちる影。
        back = ss(.04, .083, y)
        side = ss(.057, .156, x)
        fold = z-1.219-.66*x+.016*np.cos(x*32)
        c = mix(c, col['tan'], (.48*band(fold, .008, .017)+.40*band(fold+.068, .011, .019))*side)
        shadow = ss(.114, .016, np.hypot(x-.093, .68*(z-1.486)))
        c = mix(c, rgb(107, 76, 55), .62*shadow*back)
        a = np.arctan2(x, y-.012)
        drape = z-1.202-.149*a**2
        c = mix(c, col['tan'], .27*band(drape-.040, .008, .020)*back)
        c = mix(c, col['wheat'], .28*band(drape, .014, .022)*back)
        c = mix(c, rgb(228, 220, 190), .38*back*ss(1.45, 1.22, z))
        line = z-1.138-.145*x+.012*np.sin(x*29)
        c = mix(c, rgb(144, 109, 67), .46*back*band(line-.008, .006, .015))
        c = mix(c, col['wheat'], .45*back*band(line-.031, .007, .015))
        c = mix(c, col['tan'], .33*band(z-1.146-.008*np.cos(x*40), .004, .013))
        c = mix(c, rgb(113, 79, 40), .38*band(x-.068, .032, .038)*band(z-1.489, .026, .045)*front)
    else:
        c = mix(c, col['wheat'], .26*ss(1.47, 1.67, z))
        c = mix(c, col['tan'], .23*ss(.228, .143, x)*ss(-.056, -.138, y))
    return c


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    down = ss(.15, -.89, N[:, 2])
    if part == 'head':
        return expression(P, N)
    if part in ('hair', 'fringe'):
        return hair_colour(part, P, N)
    if part == 'cardigan' or part.startswith('sleeve'):
        return wool(part, P, N)
    if part.startswith('hand'):
        dx = x-joints(part == 'hand')[2, 0]+.006
        crease = band((dx+.007) % .020-.010, .0018)*ss(-.308, -.336, y)
        return mix(col['skin'], rgb(149, 71, 55), .74*crease+.51*down)
    if part == 'shirt':
        shadow = .84*ss(.058, .026, x)*ss(1.604, 1.685, z)*ss(.025, -.019, y)+.74*down
        return mix(col['shirt'], rgb(176, 135, 113), shadow)
    if part == 'bow':
        u, v = x-.060, z-1.512
        c = check(.81*u+.58*v, .81*v-.58*u, .044)
        c = mix(c, col['navy'], .42*band(u+.82*v+.005, .003, .005)*ss(1.56, 1.49, z))
        knot = ss(.024, .017, np.hypot(x, z-1.565))
        c = mix(c, rgb(55, 76, 90), .82*knot)
        c = mix(c, col['stripe'], .68*band(x-.009, .002, .002)*knot)
        return mix(c, col['navy'], .70*down+.68*ss(1.595, 1.621, z))
    if part.startswith('leg'):
        a = stocking_angle(part, P)
        rib = (.5+.5*np.cos(a*28)) * ss(.488, .537, z)
        folds = .43*ss(.16, -.88, sock_folds(part, P))
        folds += .17*ss(.12, .97, abs(N[:, 0]))
        c = mix(col['socks'], col['shade'], folds+.54*down+.35*rib)
        c = mix(c, rgb(148, 151, 154), .51*ss(.414, .591, z))
        c = mix(c, col['shade'], .16*band(z-.158, .004, .011))
        lining = check(a*.061, z-HEM, .089)
        return mix(c, .54*lining + .46*col['navy'], ss(CUFF, CUFF+.005, z))
    if part == 'skirt':
        _, _, a, f, fold = pleat_coordinates(x, y, z)
        h = z-hem_height(a)
        # ひだの谷で織り目が詰まり、裾に沿って横糸が波打つ。
        warp = abs((a*8/np.pi+.006*np.sin(18*a)) % 1-.5)
        weft = abs(((h+.012-.005*f*fold)/.091) % 1-.5)
        c = mix(col['check'], col['navy'], .35*ss(.20, .29, warp)+.31*ss(.19, .30, weft))
        c = mix(c, col['stripe'], .83*ss(.101, .058, warp)+.71*ss(.098, .047, weft))
        c = mix(c, col['stripe'], .22*band(weft-.205, .015, .020))
        c = mix(c, rgb(127, 146, 157), .14+.075*ss(.0, .14, y))
        shade = .54*ss(.213, .042, fold)+.38*down+.59*ss(1.002, 1.085, z)
        c = mix(c, col['stripe'], .15*band(fold-.28, .057, .059)*ss(1.1, .79, z))
        c = mix(c, col['stripe'], .21*band(h-.009, .002, .0025))
        shade += .53*ss(.010, -.005, h)+.49*ss(-.03, -.12, x*N[:, 0]+y*N[:, 1])
        return mix(c, col['navy'], shade)
    if part == 'wing':
        c = mix(col['rib'], col['rose'], .69*ss(.34, .98, abs(N[:, 1])))
        return mix(c, col['russet'], .54*down+.54*ss(.47, .02, abs(N[:, 1])))
    if part == 'tail':
        c = mix(col['tail'], rgb(124, 81, 69), .54*ss(.25, .91, N[:, 2]))
        tip = Spade()
        c = mix(c, rgb(121, 78, 65), .55*band((P-tip.center)@tip.side, .005, .008)*ss(.30, .38, x))
        return mix(c, rgb(50, 28, 29), .62*down+.29*ss(.30, .36, x))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        zero = np.zeros(len(q))
        rough = .81
        h = zero
        if part == 'cardigan' or part.startswith('sleeve'):
            h = .0026*yarn(part, q)+.001*noise(q*138)
            rough = .95
        elif part in ('hair', 'fringe'):
            h = .0008*noise(q*[80, 80, 9])
            rough = .58
        elif part.startswith('leg'):
            h = .0011*noise(q*90) + .00017*np.sin(q[:, 2]*710)
            rough = .94
        elif part == 'skirt':
            h = .0008*noise(q*115)
            rough = .9
        elif part in ('wing', 'tail'):
            rough = .54
        return h, zero+1, zero+.50, zero+rough
    return f


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    edge = np.minimum(u, 1-u)
    c = mix(base, col['rose'], .35*ss(.06, .48, edge)*ss(1., .20, v))
    c = mix(c, col['russet'], .93*ss(.23, .02, edge)+.65*ss(.33, .02, v)+.29*ss(.78, .99, v))
    arc = np.sin(np.pi*u)
    c = mix(c, rgb(181, 140, 136), .52*arc*ss(.13, .62, v)*(side == 'out'))
    c = mix(c, rgb(81, 33, 38), .18*ss(.65, .95, v)+.19*ss(.31, .06, edge))
    # 膜の張りが残る下端はわずかに暗く、翼指の脇には反射光を入れる。
    rim = v+.18*arc
    c = mix(c, rgb(80, 38, 38), .49*ss(.954, 1.013, rim))
    c = mix(c, rgb(201, 140, 131), .22*band(edge-.205, .038, .052)*ss(.21, .69, v))
    return c, lambda q: np.zeros(len(q)), np.full(len(P), .62)
