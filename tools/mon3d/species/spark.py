"""ライガー。金茶の折れ耳と、稲妻のような白い差し毛のある狼。"""
import numpy as np
from sculpt import Blade, Part, rot, smoothstep as ss

NAME = 'spark'
MOTION = 'quad'
CRISP = True
EXTRA = {'glow': .46, 'dim': .52, 'bound': 2.12}
SHADE = (.64, .67, .83)
PALETTE = {
    'skin': (91, 100, 196), 'lilac': (113, 124, 212), 'brow': (134, 126, 191),
    'blue': (64, 77, 210), 'dark': (37, 44, 147), 'light': (106, 118, 240),
    'bib': (88, 89, 197), 'white': (192, 209, 237), 'shade': (156, 175, 220),
    'snow': (232, 242, 255), 'tail': (110, 101, 183),
    'ear': (150, 110, 42), 'eard': (124, 81, 36), 'rim': (189, 149, 60),
    'nose': (76, 51, 57), 'mouth': (93, 53, 71), 'tongue': (204, 100, 111),
    'eye': (255, 202, 44), 'lid': (96, 50, 51), 'black': (50, 29, 46),
    'claw': (108, 108, 151), 'pad': (58, 56, 85),
}

BONES = {
    'hips':    (None,     (0, .50, 1.213), (0, .28, 1.163)),
    'spine':   ('hips',   (0, .26, 1.16), (0, .0, 1.125)),
    'chest':   ('spine',  (0, -.02, 1.10), (0, -.36, 1.17)),
    'neck':    ('chest',  (0, -.36, 1.24), (0, -.51, 1.51)),
    'head':    ('neck',   (0, -.52, 1.55), (0, -.92, 1.59)),
    'jaw':     ('head',   (0, -.78, 1.475), (0, -1.02, 1.46)),
    'ear1L':   ('head',   (.243, -.59, 1.776), (.354, -.68, 1.868)),
    'tail1':   ('hips',   (0, .68, 1.352), (.114, .936, .99)),
    'tail2':   ('tail1',  (.114, .936, .99), (.437, 1.19, .544)),
    'tail3':   ('tail2',  (.437, 1.19, .544), (.995, 1.636, .617)),
    'thighL':  ('hips',   (.184, .5, 1.165), (.227, .363, .778)),
    'shinL':   ('thighL', (.227, .363, .778), (.269, .655, .405)),
    'footL':   ('shinL',  (.269, .655, .405), (.295, .584, .08)),
    'toeL':    ('footL',  (.295, .584, .08), (.295, .435, .045)),
    'fthighL': ('chest',  (.252, -.315, 1.055), (.287, -.196, .706)),
    'fshinL':  ('fthighL', (.287, -.196, .706), (.308, -.311, .215)),
    'ffootL':  ('fshinL', (.308, -.311, .215), (.31, -.419, .057)),
}
BONE_R = {
    'hips': .255, 'spine': .24, 'chest': .265, 'neck': .235, 'head': .28, 'jaw': .09, 'ear1': .09,
    'tail1': .155, 'tail2': .174, 'tail3': .174, 'thigh': .196, 'shin': .135, 'foot': .095,
    'toe': .082, 'fthigh': .178, 'fshin': .145, 'ffoot': .125,
}
TEXEL = {'head': 1.65, 'jaw': 1.42, 'nose': 2, 'mane': .81, 'claws': .7, 'teeth': 1, 'ears': 1.1, 'tail': .88}


def lock(p, root, mid, tip, width, depth, normal, k=.025, mirror=True):
    """根元が扁平で、稜線を曲げながら先端を絞る一房。"""
    args = dict(k=k, mirror=mirror)
    p.add(Blade(root, mid, width, width * .77, depth, depth * .83, normal), **args)
    p.add(Blade(mid, tip, width * .78, .005, depth * .84, .004, normal), **args)


# 前足と後足の中心、指の付け根、左右の指の開き
PAWS = ((.31, -.439, .064), (.295, .445, .056))


def body():
    b = Part('body', voxel=.009, tris=3100)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'toe', 'fthigh', 'fshin', 'ffoot']
    b.ball((0, -.266, 1.095), (.343, .385, .371))
    b.ball((0, .08, 1.145), (.275, .419, .274), rot(5, 0, 0), k=.117)
    b.ball((0, .48, 1.201), (.282, .33, .288), k=.105)
    b.cone((0, -.32, 1.18), (0, -.542, 1.552), .327, .248, k=.121)
    b.ball((.245, -.281, 1.033), (.201, .247, .328), rot(-14, 0, 0), k=.078, mirror=True)

    # 前脚の肘は後ろへ、後脚の膝は前へ向く。手首と踵に小さなふくらみを残す。
    b.cone((.26, -.272, 1.008), (.289, -.19, .728), .179, .155, k=.076, mirror=True)
    b.cone((.289, -.19, .728), (.307, -.288, .339), .152, .096, k=.067, mirror=True)
    b.cone((.307, -.288, .36), (.311, -.323, .13), .097, .099, k=.031, mirror=True)
    b.ball((.176, .469, 1.077), (.173, .259, .324), rot(-21, -6, 0), k=.085, mirror=True)
    b.cone((.21, .442, 1.056), (.229, .366, .775), .161, .126, k=.065, mirror=True)
    b.cone((.23, .366, .799), (.269, .665, .41), .12, .078, k=.055, mirror=True)
    b.cone((.269, .664, .416), (.295, .578, .123), .078, .07, k=.036, mirror=True)

    c = Part('claws', voxel=.0045, tris=204)
    c.bones = b.bones
    for x, y, span in PAWS:
        b.ball((x, y + .065, .083), (span * 1.88, .136, .081), rot(12, 0, 0), k=.036, mirror=True)
        for offset in (-1, 0, 1):
            u, v = x + span * offset, y + .016 * abs(offset)
            b.ball((u, v, .057), (.044, .083, .054), rot(8, 0, 5 * offset), k=.013, mirror=True)
            c.cone((u, v - .056, .044), (u + .005 * offset, v - .094, .017),
                   .015, .003, k=.005, mat='claw', mirror=True)

    # 胸の中心は長く、脇の房は肩へ流す。
    for x, y, z, dx, drop, w in ((0, -.56, 1.01, 0, .354, .139),
                                 (.095, -.538, 1.025, .055, .329, .124),
                                 (.171, -.491, 1.061, .171, .279, .081),
                                 (.227, -.456, 1.148, .17, .18, .083)):
        lock(b, (x, y, z), (x + dx * .53, y - .053, z - drop * .54),
             (x + dx, y - .01, z - drop), w, .067, (0, -1, 0), .032, mirror=x > 0)
    for x, y, z, length in ((.29, -.104, .825, .172), (.234, .653, 1.067, .18),
                            (.214, .632, .969, .163), (.073, .04, .939, .173)):
        lock(b, (x, y, z), (x + .017, y + .081, z - .067),
             (x + .025, y + length, z - .117), .071, .051, (1, 0, 0))
    # 尾の付け根を両脇から包む短い房。背から腿にかけて流す。
    lock(b, (.059, .673, 1.379), (.131, .746, 1.301),
         (.196, .742, 1.247), .093, .07, (0, 1, 0), .029)
    lock(b, (.175, .622, 1.225), (.265, .621, 1.092),
         (.319, .584, .927), .084, .06, (0, 1, 0), .036)
    return b, c


def tail():
    # 三節でしなる大きな尾。共通の立ち姿では付け根が上がる。
    t = Part('tail', voxel=.009, tris=720, only=True)
    t.bones = ['hips', 'tail1', 'tail2', 'tail3']
    t.chain([(0, .574, 1.33, .133), (.009, .759, 1.302, .134), (.062, .909, 1.069, .126),
             (.194, 1.044, .78, .156), (.402, 1.154, .562, .2), (.607, 1.275, .473, .197),
             (.799, 1.417, .474, .12), (.995, 1.636, .617, .006)], n=4, k=.017)
    lock(t, (.325, 1.045, .62), (.551, 1.102, .49), (.912, 1.435, .47),
         .144, .089, (0, -1, 0), .018, mirror=False)
    lock(t, (.31, 1.23, .677), (.522, 1.393, .532), (.825, 1.558, .56),
         .129, .069, (0, 1, 0), .017, mirror=False)
    lock(t, (.312, 1.1, .575), (.536, 1.224, .34), (.807, 1.459, .34),
         .117, .078, (0, 0, -1), .016, mirror=False)
    lock(t, (.038, .94, 1.127), (.093, 1.026, .947), (.268, 1.198, .844),
         .103, .073, (0, 1, 0), .017, mirror=False)
    return t


def head_parts():
    h = Part('head', voxel=.0052, tris=1630, bone='head')
    h.ball((0, -.622, 1.633), (.383, .301, .278))
    h.ball((.162, -.697, 1.528), (.189, .205, .163), k=.072, mirror=True)
    # 頬は目尻の青い房・白い横長の房・あごに沿う房の順に重ねる。
    for root, mid, tip, width, depth in (
        ((.234, -.599, 1.716), (.354, -.638, 1.621), (.487, -.592, 1.563), .102, .089),
        ((.243, -.586, 1.568), (.364, -.57, 1.467), (.536, -.502, 1.332), .126, .107),
        ((.211, -.764, 1.57), (.281, -.784, 1.558), (.368, -.766, 1.582), .053, .056),
        ((.19, -.772, 1.546), (.326, -.767, 1.518), (.46, -.728, 1.485), .085, .077),
        ((.133, -.802, 1.467), (.261, -.799, 1.44), (.385, -.717, 1.396), .083, .077)):
        lock(h, root, mid, tip, width, depth, (0, -1, 0), .018)
    h.ball((.129, -.805, 1.456), (.167, .116, .082), rot(0, -16, 0), k=.042, mirror=True)
    # 短い鼻梁と幅の広い上唇。左右の口角から奥に向かって口を切り込む。
    h.ball((0, -.868, 1.573), (.142, .152, .107), k=.051)
    h.ball((.068, -.91, 1.512), (.135, .143, .087), rot(-6, 0, -14), k=.028, mirror=True)
    h.ball((0, -.931, 1.415), (.166, .19, .05), rot(-4, 0, 0), k=.009, cut=True)

    nose = Part('nose', voxel=.0026, tris=132, bone='head')
    nose.cone((.034, -1.035, 1.579), (0, -1.048, 1.55),
              .021, .014, mat='nose', k=.012, mirror=True)
    nose.ball((0, -1.041, 1.574), (.05, .03, .022), k=.009, mat='nose')

    j = Part('jaw', voxel=.0048, tris=328, bone='jaw')
    j.ball((0, -.889, 1.442), (.178, .147, .084), rot(-3, 0, 0), k=.02, mat='white')
    j.ball((0, -.969, 1.465), (.137, .074, .057), k=.031, mat='white')
    j.ball((0, -.924, 1.538), (.16, .161, .052), k=.009, cut=True)
    j.ball((0, -.884, 1.487), (.098, .108, .019), k=.012, mat='tongue')
    t = Part('teeth', voxel=.0032, tris=104, bone='head')
    t.cone((.078, -1.032, 1.481), (.074, -1.046, 1.439),
           .016, .002, k=.001, mat='snow', mirror=True)
    t.cone((.134, -.95, 1.476), (.136, -.958, 1.441),
           .014, .002, k=.001, mat='snow', mirror=True)

    # 金茶の耳は、立ち上がった根元の前を三角の耳先が覆う。
    r = Part('ears', voxel=.0048, tris=470, bone='ear1', soft=.005)
    r.ball((.259, -.635, 1.823), (.121, .096, .131), rot(-7, -21, -12),
           k=.025, mat='eard', mirror=True)
    r.add(Blade((.206, -.635, 1.942), (.326, -.671, 1.902),
                .063, .09, .029, .025, (0, -.32, 1)), k=.018, mat='ear', mirror=True)
    r.add(Blade((.325, -.673, 1.902), (.438, -.748, 1.787),
                .09, .007, .025, .005, (0, -.32, 1)), k=.016, mat='ear', mirror=True)
    return h, nose, j, t, r


def mane():
    # 頭の後ろから肩に向かって、徐々に寝ていくたてがみ。
    m = Part('mane', voxel=.007, tris=1890)
    m.bones = ['head', 'neck', 'chest']
    m.cone((0, -.402, 1.61), (0, -.165, 1.348), .244, .224, k=.07)
    # 背の中心は一房、二房を交互に置く。
    for y, z, dy, dz, w in ((-.454, 1.763, .208, .119, .08),
                             (-.288, 1.682, .293, .135, .098),
                             (-.136, 1.539, .318, .082, .087)):
        lock(m, (0, y, z), (0, y + dy * .55, z + dz * .33), (0, y + dy, z + dz),
             w, .065, (0, 1, 0), .014, mirror=False)
    for x, y, z, dx, dy, dz, w in (
        (.051, -.42, 1.735, .08, .193, .127, .062),
        (.048, -.247, 1.668, .119, .262, .095, .068),
        (.047, -.118, 1.539, .099, .292, .058, .067)):
        lock(m, (x, y, z), (x + dx * .47, y + dy * .59, z + dz * .32),
             (x + dx, y + dy, z + dz), w, .058, (0, 1, 0), .013)
    # 先端の列を半段ずらし、外側ほど広く反らせる。
    for x, y, z, dx, dy, dz, w in (
        (.128, -.441, 1.703, .159, .248, .143, .074),
        (.129, -.294, 1.671, .23, .299, .139, .068),
        (.217, -.363, 1.61, .157, .293, .061, .09),
        (.122, -.153, 1.586, .199, .287, .076, .068),
        (.198, -.242, 1.563, .245, .314, .008, .061),
        (.244, -.396, 1.501, .236, .29, .011, .064),
        (.134, -.103, 1.491, .171, .273, -.019, .064),
        (.193, -.221, 1.465, .225, .337, -.047, .081),
        (.218, -.339, 1.42, .227, .307, -.11, .092),
        (.184, -.177, 1.409, .198, .314, -.158, .074),
        (.253, -.38, 1.343, .182, .343, -.172, .096)):
        lock(m, (x, y, z), (x + dx * .5, y + dy * .53, z + dz * .4 - .025),
             (x + dx, y + dy, z + dz), w, .076 if z < 1.45 else .062, (.39, 1, 0), .016)
    return m


def parts():
    return [*body(), tail(), *head_parts(), mane()]


def sheets():
    return []


EYE_X, EYE_Z = .175, 1.655


def displace(part, P, N):
    if part == 'head':
        x, y, z = P.T
        u = x - EYE_X
        v = z - EYE_Z - .27 * u
        fold = np.exp(-(u / .097) ** 2 - ((v - .053) / .033) ** 2)
        socket = np.exp(-(u / .079) ** 2 - ((v - .017) / .042) ** 2)
        return ss(-.72, -.81, y) * (.014 * fold - .011 * socket)
    return np.zeros(len(P))


COL = {key: np.array(rgb) / 255 for key, rgb in PALETTE.items()}


def blend(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def edge(x, points):
    return np.interp(x, *zip(*points))


def eyes(C, x, y, z):
    # 目頭を低く、上瞼は目尻で跳ね、虹彩の下端に金色を残す。
    u = x - EYE_X
    v = z - EYE_Z - .057 * u
    near = ss(-.737, -.791, y)
    top = edge(u, [(-.064, -.008), (-.041, .018), (.021, .036), (.064, .043), (.088, .032)])
    base = edge(u, [(-.064, -.011), (-.035, -.012), (-.011, -.022), (.02, -.011),
                    (.053, .021), (.083, .026), (.088, .031)])
    arch = ss(-.004, .002, np.minimum.reduce([top - v, v - base, u + .064, .088 - u]))
    iris = ss(1.06, .94, ((u + .003) / .047) ** 2 + ((v + .006) / .045) ** 2)
    iris *= ss(.023, .01, v - .23 * u)
    gold = blend(COL['eye'], np.array([178, 70, 14]) / 255, ss(-.04, -.007, v - .19 * u))
    gold = blend(gold, COL['black'], ss(1.2, .86, ((u + .01) / .010) ** 2 + (v / .033) ** 2))
    gold = blend(gold, np.ones(3), ss(.009, .005, np.hypot(u - .015, v + .022)) * .63)
    C = blend(C, gold, iris * near)
    lid = blend(COL['lid'], COL['black'], ss(-.018, .053, v) * .69)
    return blend(C, lid, near * arch)


def hair_streaks(color, x, z, alpha, ridges):
    # 各房の縁に沿った細い影と照り返し。両端を絞って毛先を馴染ませる。
    value = np.zeros(len(x))
    for x0, z0, x1, z1, bend, size in ridges:
        t = np.clip((z - z0) / (z1 - z0), 0, 1)
        arc = 4 * t * (1 - t)
        u = (x - x0 - t * (x1 - x0) - bend * arc) / (size * arc + .001)
        value += arc * (.09 * ss(1.7, .12, np.abs(u - 1.1)) - .14 * ss(1., .1, np.abs(u)))
    return color * (1 + alpha * value)[:, None]


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    _, ny, nz = N.T
    if part == 'body':
        back = ss(-.22, .49, y)
        C = blend(COL['skin'], COL['blue'], back)
        C = blend(C, COL['lilac'], ss(.05, .32, x) * (1 - back) * ss(1.24, .76, z))
        C = blend(C, COL['dark'], .59 * back * ss(.22, -.77, nz))
        # 脇から胸に回り込む白い房と、その上を覆う青いV字の襟。
        height = edge(x, [(0, .935), (.146, 1.047), (.16, .97), (.204, 1.065),
                          (.236, 1.008), (.341, 1.223), (.385, 1.096)])
        width = edge(z, [(.641, .108), (.704, .176), (.784, .347), (.94, .254),
                         (.958, .381), (1.103, .316), (1.24, .27)])
        bib = ss(-.28, -.426, y) * ss(width + .008, width - .008, x)
        C = blend(C, COL['bib'], ss(.83, 1.02, z) * ss(-.14, -.45, y))
        fur = blend(COL['shade'], COL['white'], ss(-.98, -.25, nz))
        C = blend(C, fur, bib * ss(height + .006, height - .006, z))
        # 白い足先の境目は前後で高さを変え、脚の周りにギザギザを刻む。
        u = x - np.where(y < .05, .294, .238)
        border = edge(u, [(-.15, .645), (-.103, .588), (-.081, .618), (-.046, .543),
                          (.011, .617), (.064, .526), (.116, .655), (.151, .642)])
        border += .244 * back - .09 * (1 - back) + .015 * np.sin(y * 31 + u * 18)
        sock = ss(border + .006, border - .006, z)
        C = blend(C, blend(COL['white'], COL['snow'], back * .73), sock)
        C = blend(C, COL['shade'], sock * .71 * ss(.022, .087, u))
        C = hair_streaks(C, x, z, ss(.416, .632, y), (
            (.1, 1.36, .184, 1.267, .024, .007),
            (.143, 1.337, .262, 1.129, .043, .011),
            (.183, 1.185, .315, .926, .027, .009),
            (.161, 1.105, .262, .98, .016, .005),
            (.16, .921, .253, .778, .032, .011),
            (.2, .71, .285, .508, .031, .012),
            (.292, .679, .253, .387, -.022, .013),
            (.26, .46, .202, .224, .016, .016)))
        for px, py, span in PAWS:
            pads = np.hypot((x - px) / .065, (y - py - .081) / .061)
            for i in (-1, 0, 1):
                pads = np.minimum(pads, np.hypot((x - px - span * i) / .029, (y - py - .016 * abs(i) + .012) / .045))
            C = blend(C, COL['pad'], ss(1.09, .95, pads) * ss(.041, .021, z))
    elif part == 'tail':
        C = blend(COL['blue'], COL['tail'], ss(.11, .4, x) * ss(.91, .52, y - x))
        # 尾の表側は稲妻形の白い縁取り。裏側は白い房が付け根寄りから覗く。
        w = edge(z, [(.26, .599), (.347, .462), (.394, .612), (.49, .716),
                     (.505, .608), (.589, .721), (.692, .654)])
        w -= .188 * ss(.715, .975, y - x) * ss(.987, .69, z)
        fur = blend(COL['shade'], COL['snow'], ss(-.75, .51, nz + ny * .54))
        C = blend(C, fur, ss(w - .006, w + .006, x + .48 * (y - x - .66)))
    elif part == 'mane':
        C = blend(COL['dark'], COL['blue'], ss(-.42, .72, nz) * .79 + ss(.16, .48, x) * .29)
        C = blend(C, COL['light'], .27 * ss(.48, .96, nz))
        C = blend(C, COL['skin'], .65 * ss(-.018, -.35, y) * ss(.5, -.36, ny))
    elif part == 'head':
        C = blend(COL['bib'], COL['lilac'], ss(.414, .124, x) * ss(-.517, -.797, y))
        C = blend(C, COL['brow'], (ss(1.819, 1.898, z) + .72 * ss(1.755, 1.658, z)) * ss(.302, .165, x))
        ridge = edge(x, [(0, 1.666), (.079, 1.611), (.113, 1.619), (.18, 1.63), (.231, 1.65),
                         (.254, 1.605), (.366, 1.611), (.395, 1.542), (.472, 1.503)])
        cheeks = ss(-.596, -.646, y) * ss(ridge + .005, ridge - .005, z)
        fur = blend(COL['shade'], COL['white'], .24 + .76 * ss(1.43, 1.536, z))
        C = blend(C, fur, cheeks)
        # 口腔の奥は暗く、口角は頬の白へぼかす。
        inner = ss(1.48, 1.465, z) * ss(-.779, -.85, y) * ss(-.53, -.85, nz)
        C = blend(C, COL['mouth'], inner * ss(.168, .125, x) * ss(1.384, 1.432, z))
        lip = 1.473 - .017 * ss(.036, .087, x)
        line = ss(.011, .003, np.abs(z - lip)) * ss(-.983, -1.024, y)
        C = blend(C, COL['mouth'], .67 * line * ss(.167, .116, x))
        C = eyes(C, x, y, z)
    elif part == 'jaw':
        C = blend(COL['white'], COL['mouth'], ss(1.47, 1.482, z) * ss(-.99, -.62, ny))
        C = blend(C, COL['tongue'], ss(1.483, 1.5, z) * ss(.11, .075, x) * ss(-1.016, -.989, y))
    elif part == 'nose':
        C = blend(C, COL['mouth'], ss(1.563, 1.597, z))
        C = blend(C, COL['black'], ss(.013, .007, np.hypot(x - .034, z - 1.567)))
    elif part == 'ears':
        C = blend(C, COL['rim'], .34 * ss(.15, .82, nz))
    return C


def detail(part, HP, HN, Scales, noise):
    def surface(q):
        one = np.ones(len(q))
        if part in ('nose', 'teeth', 'claws', 'ears', 'jaw'):
            rough = .57 if part == 'nose' else .65
            return 0 * one, one, .5 * one, rough * one
        x, y, z = q.T
        # 毛の向きを頬は外へ、背は後方へ、腿から下は足先へ流す。
        if part == 'head':
            p = np.c_[x * 12, (y - x * .55) * 44, (z + x * .42) * 59]
            k = .15 + .25 * ss(.19, .36, x)
        elif part == 'tail':
            p = np.c_[x * 8, (y - .65 * x) * 42, (z - 1.3 * (x - .64) ** 2) * 46]
            k = .85
        elif part == 'mane':
            p = np.c_[(x - .63 * y) * 44, y * 11, z * 49]
            k = .66
        else:
            thigh = ss(.05, .46, y)
            arch = ss(.65, 1.39, z)
            p = np.c_[(x + .115 * arch * thigh) * 53, y * 48, z * 8]
            k = .42 + .79 * thigh
        flow = noise(q * 7)[:, None] - .5
        a = noise(p + flow * 1.14)
        b = noise(p * .37 + 17 + flow * .55)
        if part == 'body':
            h = ss(.79, 1.09, z) * ss(.68, .16, y)
            plane = np.c_[x * 54, y * 8, (z - y * .21) * 45]
            a += (noise(plane + flow * 1.16) - a) * h
            b += (noise(plane * .36 + 17 + flow * .52) - b) * h
        height = k * (.0015 * a + .0031 * b)
        return height, 1 - .095 * k * (1 - a), .5 + k * (.23 * a + .63 * b - .43), .76 * one
    return surface
