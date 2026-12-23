"""ガルルモン。切り立った耳、三枚ずつの飾り毛、背を覆う藍の縞としなる細尾。"""
import numpy as np
import spark
from sculpt import Blade, Part, rot, smoothstep as ss, spline
from spark import MOTION, blend, edge, hair_streaks, lock

NAME = 'garurumon_ssr'
CRISP = True
EXTRA = {'glow': .46, 'dim': .51, 'bound': 2.18}
SHADE = (.79, .81, .916)
PALETTE = {
    'skin': (140, 157, 205), 'ice': (158, 176, 222), 'shadow': (88, 102, 156),
    'white': (214, 222, 249), 'silver': (155, 166, 201), 'grey': (119, 130, 168),
    'indigo': (62, 65, 130), 'navy': (35, 36, 83), 'ink': (25, 24, 49),
    'nose': (43, 41, 49), 'mouth': (77, 37, 46), 'lip': (42, 22, 35),
    'teeth': (255, 246, 219), 'tongue': (137, 51, 69), 'pad': (124, 77, 102),
    'claw': (119, 52, 91), 'rose': (194, 104, 153),
}
COL = {key: np.asarray(rgb) / 255 for key, rgb in PALETTE.items()}

# 尾は片側へ弧を描く。立ち姿で上に向く付け根の分だけ、中央の節を低く置く。
TAIL = [(0, .704, 1.263, .086), (.084, .879, 1.165, .068),
        (.213, .947, 1.011, .055), (.347, .918, .864, .05),
        (.488, .826, .692, .047), (.624, .688, .584, .046),
        (.765, .527, .553, .046), (.931, .379, .638, .049),
        (1.119, .286, .865, .067), (1.284, .239, 1.129, .003)]

TAIL_PATH = spline(TAIL, 5)
TAIL_DIST = np.r_[0., np.cumsum(np.linalg.norm(np.diff(TAIL_PATH[:, :3], axis=0), axis=1))]
RING_STEP = .167
TAIL_PATH[:, 3] *= 1 - .11 * np.exp(-(((TAIL_DIST + .046) % (2 * RING_STEP) - RING_STEP) / .026) ** 2)

BONES = {
    **spark.BONES,
    'head': ('neck', (0, -.52, 1.54), (0, -.95, 1.56)),
    'jaw': ('head', (0, -.781, 1.394), (0, -1.056, 1.323)),
    'ear1L': ('head', (.207, -.578, 1.693), (.379, -.524, 2.078)),
    'tail1': ('hips', (0, .71, 1.27), TAIL[3][:3]),
    'tail2': ('tail1', TAIL[3][:3], TAIL[6][:3]),
    'tail3': ('tail2', TAIL[6][:3], TAIL[-1][:3]),
}
BONE_R = {**spark.BONE_R, 'tail1': .132, 'tail2': .121, 'tail3': .115}
TEXEL = {'head': 1.92, 'jaws': 1.08, 'nose': 1.28, 'mane': 1.02, 'claws': .77,
         'fangs': .96, 'lower': .96, 'ears': 1.24, 'tail': .93,
         'bib': 1.11, 'ruff': 1.09, 'body': 1.16}

# 頬と顎の支点をそろえたまま、耳に対して顔を広く、高く取る。
FACE_XF = ((0, -.65, .76), (1.043, 1., 1.076))
BONE_XF = {'head': FACE_XF, 'jaw': FACE_XF}

# 左右の足の中心、爪の根元の前後位置、指の間隔
PAWS = ((.335, -.48, .14), (.3, .401, .133))


def body():
    b = Part('body', voxel=.0068, tris=2420)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'toe',
               'fthigh', 'fshin', 'ffoot']
    b.ball((0, -.257, 1.088), (.359, .393, .388))
    b.ball((0, .078, 1.145), (.307, .45, .315), rot(4, 0, 0), k=.118)
    b.ball((0, .463, 1.176), (.37, .37, .397), k=.124)
    b.cone((0, -.315, 1.187), (0, -.534, 1.536), .314, .228, k=.114)
    b.ball((.234, -.276, 1.032), (.175, .249, .329), rot(-13, 0, 0), k=.087, mirror=True)

    # 前脚は肘の下まで太く、手首から三つの指へ広げる。
    b.cone((.261, -.277, 1.02), (.281, -.193, .733), .171, .152, k=.082, mirror=True)
    b.cone((.281, -.193, .732), (.295, -.275, .383), .153, .122, k=.069, mirror=True)
    b.cone((.295, -.275, .384), (.306, -.33, .154), .122, .117, k=.043, mirror=True)
    b.ball((.184, .465, 1.022), (.214, .292, .361), rot(-21, -6, 0), k=.101, mirror=True)
    b.cone((.217, .434, .999), (.241, .366, .77), .18, .148, k=.077, mirror=True)
    b.cone((.24, .366, .784), (.259, .658, .429), .155, .115, k=.052, mirror=True)
    b.cone((.259, .66, .431), (.277, .578, .133), .115, .108, k=.035, mirror=True)
    for x, y, z, ln in ((.283, -.115, .824, .208), (.238, .635, 1.03, .183),
                        (.222, .625, .923, .169), (.102, .054, .921, .179)):
        lock(b, (x, y, z), (x + .007, y + .097, z - .058),
             (x + .023, y + ln, z - .116), .073, .059, (1, 0, 0))

    c = Part('claws', voxel=.004, tris=526)
    c.bones = b.bones
    for x, y, span in PAWS:
        b.ball((x, y + .103, .1), (span * 1.3, .161, .097), rot(6, 0, 0), k=.05, mirror=True)
        for i in (-1, 0, 1):
            u, v = x + span * i, y + .017 * abs(i)
            b.ball((u, v, .078), (.07, .115, .078), rot(10, 0, 10 * i), k=.015, mirror=True)
            dx = .036 + i * .044
            c.chain([(u, v - .071, .097, .039), (u + dx * .5, v - .143, .075, .031),
                     (u + dx, v - .198, .009, .002)], n=4, k=.003, mat='claw', mirror=True)
    # 踵の内側には後ろから見える小さい爪と、飛節を覆う短い毛束がある。
    c.chain([(.204, .61, .164, .026), (.185, .638, .129, .02), (.17, .635, .083, .002)],
            n=3, k=.002, mat='claw', mirror=True)
    lock(b, (.244, .672, .498), (.235, .734, .423), (.208, .744, .334),
         .059, .047, (0, 1, 0), .016)
    return b, c


def bib():
    b = Part('bib', voxel=.0068, tris=444)
    b.bones = ['chest', 'neck']
    # 三角に垂れる襟の下段と、喉の奥から手前へ折り返す上段。
    b.ball((0, -.537, 1.027), (.25, .138, .234))
    for x, y, z, tx, ty, tz, width, depth in (
            (0, -.573, 1.056, 0, -.592, .733, .175, .114),
            (.121, -.548, 1.063, .188, -.579, .792, .128, .084),
            (.192, -.485, 1.113, .322, -.566, .847, .119, .086),
            (.221, -.469, 1.19, .367, -.521, .956, .095, .082),
            (0, -.617, 1.252, 0, -.705, .916, .157, .089),
            (.082, -.593, 1.236, .122, -.682, .971, .113, .081),
            (.146, -.573, 1.232, .221, -.649, 1.006, .092, .078)):
        lock(b, (x, y, z), ((x + tx) / 2, ty - .012, (z + tz) / 2),
             (tx, ty, tz), width, depth, (0, -1, 0), .028, mirror=x > 0)
    return b


def tail():
    t = Part('tail', voxel=.0068, tris=432, only=True)
    t.bones = ['hips', 'tail1', 'tail2', 'tail3']
    # 縞に合わせて節を軽く絞り、上を向いた先だけを一回り広く取る。
    for a, b in zip(TAIL_PATH, TAIL_PATH[1:]):
        t.cone(a[:3], b[:3], a[3], b[3], k=.004)
    return t


def head():
    h = Part('head', voxel=.0045, tris=1290, bone='head')
    h.ball((0, -.649, 1.553), (.336, .302, .253))
    h.ball((.152, -.702, 1.502), (.168, .217, .167), k=.067, mirror=True)
    # 眼窩の上の骨と、頬の後ろの青い房。
    h.cone((.077, -.889, 1.588), (.219, -.821, 1.641), .058, .073, k=.047, mirror=True)
    for a, m, tip, w, d in (
            ((.196, -.58, 1.577), (.319, -.548, 1.45), (.491, -.492, 1.322), .135, .12),
            ((.167, -.56, 1.534), (.302, -.552, 1.334), (.437, -.55, 1.112), .15, .119),
            ((.15, -.723, 1.462), (.206, -.752, 1.35), (.278, -.723, 1.207), .115, .09)):
        lock(h, a, m, tip, w, d, (0, -1, 0), .032)
    # 鼻梁から上唇へ。口角に沿って上がる口の切れ目を彫り込む。
    h.ball((0, -.915, 1.53), (.113, .152, .103), k=.044)
    h.ball((.067, -.957, 1.462), (.118, .149, .079), rot(-2, -7, -15), k=.026, mirror=True)
    h.ball((.154, -.879, 1.494), (.087, .122, .083), rot(1, -13, -29), k=.039, mirror=True)
    h.ball((0, -.984, 1.339), (.242, .217, .065), k=.012, cut=True)
    h.ball((.151, -.949, 1.386), (.079, .155, .052), rot(2, -26, 0),
           k=.013, cut=True, mirror=True)
    nose = Part('nose', voxel=.0026, tris=110, bone='head')
    nose.ball((0, -1.082, 1.501), (.056, .038, .027), mat='nose')
    nose.cone((.031, -1.08, 1.5), (0, -1.097, 1.468), .023, .014, mat='nose', k=.009, mirror=True)
    return h, nose


def ruff():
    # 白い頬毛は顔の横から二段の飾り毛の手前を覆う。
    r = Part('ruff', voxel=.0055, tris=635, bone='head')
    r.ball((.223, -.767, 1.45), (.096, .102, .149), rot(-8, 12, 0), mirror=True)
    for x, y, z, tx, ty, tz, w, d in (
            (.212, -.749, 1.528, .477, -.657, 1.746, .089, .069),
            (.24, -.737, 1.52, .481, -.673, 1.59, .078, .067),
            (.233, -.774, 1.49, .411, -.738, 1.445, .062, .061),
            (.203, -.798, 1.475, .359, -.799, 1.363, .058, .059),
            (.183, -.798, 1.445, .315, -.784, 1.294, .06, .06),
            (.158, -.76, 1.442, .244, -.785, 1.23, .07, .065)):
        lock(r, (x, y, z), ((x + tx) * .5, (y + ty) * .5 - .062, (z + tz) * .5 - .01),
             (tx, ty, tz), w, d, (0, -1, 0), .017)
    return r


def jaws():
    j = Part('jaws', voxel=.0046, tris=286, bone='jaw')
    j.ball((0, -.923, 1.286), (.186, .167, .071), mat='white')
    j.ball((.127, -.861, 1.343), (.085, .133, .086), rot(11, -27, 0),
           k=.048, mirror=True, mat='white')
    j.ball((0, -.962, 1.389), (.174, .189, .079), k=.013, cut=True, mat='mouth')
    j.ball((0, -.914, 1.317), (.124, .104, .023), mat='tongue', k=.012)
    # 暗い歯茎は口の奥まで入れる。側面の犬歯を長くして両顎で交互に噛み合わせる。
    gums = Part('gums', voxel=.005, tris=98, bone='head')
    gums.ball((0, -.894, 1.382), (.203, .142, .084), mat='mouth')
    top = Part('fangs', voxel=.0028, tris=342, bone='head')
    bot = Part('lower', voxel=.0028, tris=258, bone='jaw')
    for x, y, z, size, length in (
            (.02, -1.066, 1.413, .019, .051), (.06, -1.066, 1.407, .018, .05),
            (.096, -1.043, 1.411, .022, .072), (.126, -1.013, 1.423, .018, .059),
            (.151, -.985, 1.435, .018, .058), (.173, -.955, 1.446, .017, .056),
            (.187, -.923, 1.451, .016, .05)):
        top.cone((x, y, z), (x - .003, y - .007, z - length),
                 size, .0018, k=.001, mat='teeth', mirror=True)
    for x, y, z, size, length in (
            (.017, -1.06, 1.305, .0165, .047), (.052, -1.058, 1.308, .0175, .047),
            (.083, -1.046, 1.309, .019, .059), (.122, -1.015, 1.328, .019, .066),
            (.15, -.979, 1.342, .018, .052), (.175, -.946, 1.356, .017, .049)):
        bot.cone((x, y, z), (x + .003, y - .014, z + length),
                 size, .0015, k=.001, mat='teeth', mirror=True)
    return j, gums, top, bot


# 耳の外へ開く三枚。前後にもずらし、斜めから見た時にも間に谷が残るようにする。
FAN = [
    ((.185, -.536, 1.63), (.408, -.45, 1.86), (.674, -.338, 2.074), .084),
    ((.199, -.493, 1.605), (.436, -.392, 1.766), (.678, -.284, 1.898), .077),
    ((.195, -.448, 1.582), (.43, -.329, 1.664), (.648, -.219, 1.73), .067),
]


def ears():
    r = Part('ears', voxel=.0044, tris=300, bone='ear1')
    r.add(Blade((.193, -.62, 1.658), (.288, -.586, 1.86),
                .12, .075, .075, .056, (0, -1, 0)), k=.02, mirror=True)
    r.add(Blade((.287, -.586, 1.858), (.388, -.526, 2.11),
                .079, .004, .056, .003, (0, -1, 0)), k=.01, mirror=True)
    for x, z in ((.267, 1.714), (.284, 1.789)):
        r.add(Blade((x, -.64, z), (x + .086, -.677, z + .034),
                    .046, .004, .048, .004, (0, -1, 0)), k=.011, mirror=True)
    out = [r]
    for i, (a, m, tip, w) in enumerate(FAN):
        f = Part('fan' + str(i), voxel=.0053, tris=136, bone='ear1')
        f.add(Blade(a, m, w * .58, w, .045, .043, (0, -1, 0)), mirror=True)
        f.add(Blade(m, tip, w, .003, .042, .003, (0, -1, 0)), k=.01, mirror=True)
        out.append(f)
    return out


def mane():
    m = Part('mane', voxel=.006, tris=846)
    m.bones = ['head', 'neck', 'chest']
    m.cone((0, -.45, 1.599), (0, -.218, 1.417), .21, .243, k=.054)
    # 頭頂の三つの穂と後ろに向いた白い毛束。
    for x, y, z, tx, ty, tz, w, d in (
            (0, -.532, 1.7, 0, -.43, 1.943, .059, .062),
            (.065, -.534, 1.691, .135, -.428, 1.978, .064, .066),
            (.085, -.413, 1.726, .193, -.173, 1.814, .071, .054),
            (.081, -.352, 1.69, .293, -.072, 1.693, .068, .062),
            (.098, -.273, 1.677, .358, -.003, 1.547, .091, .069),
            (.109, -.303, 1.601, .367, .04, 1.381, .089, .07),
            (.058, -.273, 1.67, .236, .074, 1.48, .073, .063),
            (.038, -.236, 1.746, .143, .092, 1.515, .068, .071),
            (.025, -.256, 1.78, .088, .025, 1.632, .056, .052),
            (.19, -.42, 1.428, .445, -.124, 1.226, .113, .081),
            (.215, -.46, 1.508, .464, -.184, 1.365, .107, .099)):
        lock(m, (x, y, z), ((x + tx) * .5, (y + ty) * .5, (z + tz) * .5 + .02),
             (tx, ty, tz), w, d, (0, 1, .27), .017, mirror=x != 0)
    # 背甲は一枚ずつ根を埋める。後方ほど低く寝かせ、前の板の根元を隠す。
    out = [m]
    for i, (y, z, dy, h) in enumerate(PLATES):
        plate = Part('plate' + str(i), voxel=.006, tris=74)
        plate.bones = ['neck', 'chest', 'spine', 'hips']
        shoulder = (0, y + .6 * dy, z + .58 * h)
        plate.add(Blade((0, y, z), shoulder, .055, .041, .103, .056, (0, 1, 0)))
        plate.add(Blade(shoulder, (0, y + dy, z + h), .041, .003, .057, .003, (0, 1, 0)), k=.009)
        out.append(plate)
    return out


PLATES = ((.036, 1.489, .195, .303), (.241, 1.469, .185, .253),
          (.443, 1.431, .171, .235))


def parts():
    face_parts = [*head(), ruff(), *jaws()]
    for part in face_parts:
        part.xf = FACE_XF
    return [*body(), bib(), tail(), *face_parts, *ears(), *mane()]


def sheets():
    return []


def displace(part, P, N):
    if part == 'head':
        x, y, z = P.T
        u = x - .129
        v = z - 1.581 - .48 * u
        brow = np.exp(-(u / .096) ** 2 - ((v - .05) / .025) ** 2)
        socket = np.exp(-(u / .075) ** 2 - (v / .045) ** 2)
        return ss(-.73, -.815, y) * (.014 * brow - .013 * socket)
    return np.zeros(len(P))


def polygon(u, v, points, feather=.004):
    """模様の輪郭までの距離から縁をぼかす。凹んだ角を含んだ閉曲線にも対応。"""
    inside = np.zeros(len(u), dtype=bool)
    d = np.full(len(u), 10.)
    a, b = points[-1]
    for c, e in points:
        x, y = u - a, v - b
        dx, dy = c - a, e - b
        t = np.clip((x * dx + y * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.minimum(d, (x - t * dx) ** 2 + (y - t * dy) ** 2)
        if dy:
            inside ^= ((v > b) != (v > e)) & (x < y * dx / dy)
        a, b = c, e
    return ss(-feather, feather, np.where(inside, 1, -1) * np.sqrt(d))


def face(x, y, z, nz):
    # 正中線からの距離と目の高さを基準に、額と頬の模様を表面に沿わせる。
    u = x
    v = z - 1.581 + .134 * (y + .92)
    f = ss(-.61, -.729, y)
    C = blend(COL['skin'], COL['shadow'], .68 * ss(.179, .343, x) + .28 * ss(-.44, -.81, nz))
    border = edge(u, [(0, -.096), (.047, -.067), (.057, .01), (.079, .0),
                      (.179, .026), (.221, .037), (.262, .066), (.326, .009)])
    cheek = ss(border + .004, border - .005, v) * ss(-.627, -.81, y)
    C = blend(C, COL['white'], cheek)
    # 額の二重の山形、眉とこめかみ、目尻から二本ずつ走る縞。
    marks = [
        [(-.01, .118), (.012, .124), (.035, .159), (.032, .12), (0, .095), (-.01, .095)],
        [(-.01, .049), (.017, .084), (.05, .106), (.058, .139), (.064, .097),
         (.031, .076), (0, .026), (-.01, .026)],
        [(.055, .033), (.093, .108), (.161, .124), (.14, .177), (.184, .137),
         (.18, .1), (.119, .089)],
        [(.067, .141), (.078, .178), (.056, .219), (.047, .29), (.09, .29),
         (.087, .204), (.102, .179)],
        [(.12, -.072), (.145, -.055), (.188, -.046), (.222, .02), (.224, -.03), (.2, -.068)],
        [(.158, -.081), (.216, -.074), (.245, -.013), (.249, -.061), (.221, -.099)],
    ]
    mark = np.maximum.reduce([polygon(u, v, p) for p in marks])
    C = blend(C, COL['indigo'], mark * f)
    C = blend(C, COL['shadow'], .51 * ss(.239, .372, x) * ss(1.56, 1.604, z))
    # 眼間の折れ線と鼻筋、黒く跳ね上がる目尻。
    fold = edge(u, [(0, .005), (.024, .017), (.043, .006), (.073, -.01), (.1, .012)])
    C = blend(C, COL['shadow'], .8 * ss(.012, .004, np.abs(v - fold)) * ss(.11, .063, u) * f)
    outer = polygon(u, v, [(.066, -.05), (.072, -.018), (.116, .041), (.21, .078),
                            (.195, .038), (.196, .002), (.17, -.038), (.121, -.043),
                            (.089, -.035)])
    inner = polygon(u, v, [(.086, -.024), (.125, .028), (.175, .049),
                            (.179, .004), (.16, -.025), (.123, -.035)])
    pupil = ((u - .13) / .012) ** 2 + ((v - .002) / .022) ** 2
    iris = ((u - .13) / .037) ** 2 + ((v - .003) / .043) ** 2
    gold = blend(np.array([1., .8, .26]), np.array([.87, .36, .017]), ss(-.028, .024, v))
    gold = blend(gold, np.array([.33, .14, .04]), ss(.66, 1.08, iris))
    gold = blend(gold, np.array([.027, .014, .027]), ss(1.22, .64, pupil))
    gold = blend(gold, np.ones(3), ss(.011, .005, np.hypot(u - .143, v - .012)))
    eye = blend(np.ones(3), gold, ss(1.21, .97, iris))
    C = blend(C, np.array([.034, .022, .059]), outer * f)
    C = blend(C, eye, inner * f)
    line = ss(.008, .002, u) * ss(1.48, 1.455, z) * ss(-1.02, -1.072, y)
    C = blend(C, COL['grey'], line)
    lip = 1.412 + .047 * ss(.085, .182, x) - .011 * ss(.02, .069, x)
    mouth = ss(lip + .012, lip + .003, z) * ss(-.819, -.91, y) * ss(.23, .188, x)
    C = blend(C, COL['lip'], mouth)
    ridge = edge(x, [(.219, 1.25), (.286, 1.351), (.359, 1.264), (.404, 1.244), (.47, 1.251)])
    arch = ss(-.477, -.677, y) * ss(.188, .253, x) * ss(1.49, 1.335, z)
    C = blend(C, COL['indigo'], arch * ss(.032, .014, np.abs(z - ridge)))
    C = blend(C, COL['navy'], .6 * ss(.163, .354, x) * ss(-.27, -.851, nz))
    return C


def detail(part, HP, HN, Scales, noise):
    if part in ('body', 'tail', 'mane', 'head'):
        base = spark.detail(part, HP, HN, Scales, noise)

        def fur(q):
            h, cv, tone, rough = base(q)
            return h * .5, .5 + cv * .5, .25 + tone * .5, rough
        return fur

    def surface(q):
        one = np.ones(len(q))
        sheen = .44 if part in ('claws', 'nose', 'fangs', 'lower') else .73
        return 0 * one, one, .5 * one, sheen * one
    return surface


def coat(x, y, z, ny, nz):
    rear = ss(.031, .232, y)
    leg = x - (.29 - .032 * rear)
    C = blend(COL['skin'], COL['ice'], .26 * rear + .18 * ss(.15, .87, nz))
    C = blend(C, COL['shadow'], .55 * ss(-.42, -.86, nz) * ss(.94, 1.24, z))
    C = blend(C, COL['silver'], ss(.245, .114, x) * ss(1.202, 1.027, z))
    # 背の上面から両脇へ弓なりに回り、鋭く切れる四本の縞。
    arc = np.arctan2(y - .463, z - 1.176)
    for i, (root, radius, thick) in enumerate(((.235, .371, .091), (.527, .335, .055),
                                               (.747, .329, .049), (.975, .298, .056))):
        fall = x * (1.07 + .09 * i) + .024 * np.sin(x * 31)
        width = thick * ss(radius, .173, x)
        band = ss(width + .017, width - .013, np.abs(arc - root - fall))
        C = blend(C, COL['indigo'], band * ss(.006, .026, width) * ss(1.058, 1.144, z))
    # 背甲の両縁と尾の付け根の下に、短く柔らかい陰を残す。
    crest = ss(.064, .024, x) * ss(1.41, 1.527, z) * ss(-.055, .11, y) * ss(.699, .594, y)
    base = np.hypot(x / .103, (z - 1.222) / .124)
    C = blend(C, COL['navy'], .47 * crest + .52 * ss(1.14, .82, base) * ss(.71, .806, y))
    # 胴の縞も背からわき腹へ細く流す。
    for root, length in ((-.169, .367), (.012, .45), (.205, .37)):
        h = (1.49 - z) / length
        v = y - root - .142 * h - .058 * np.sin(h * 5) - .091 * ss(.68, 1., h)
        d = .041 * ss(1, .54, h)
        C = blend(C, COL['indigo'], ss(d + .006, d - .007, np.abs(v)) * ss(.002, .014, d))
    # 肩、腿の外側から胸や踵へ回り込み、両端で細くなる。
    for z0, dz, w, x0 in ((1.034, .21, .041, .185), (.79, .096, .031, .16),
                          (.687, -.046, .029, .172), (.578, -.045, .028, .17)):
        k = ss(x0, .388, x)
        h = z0 + dz * (k - .5) + .019 * np.sin(35 * x + z0 * 46)
        h += .063 * ss(.391, .12, np.abs(y - .133)) - .027 * rear
        width = w * ss(.014, .6, k) * ss(.178, .333, np.abs(y - .104))
        C = blend(C, COL['indigo'], ss(width + .006, width - .005, np.abs(z - h))
                  * ss(.003, .011, width) * (1 if z0 > .76 else rear))
    # 肩の外側の白い差し毛。胸の房との境を細い影で区切る。
    shoulder = ss(-.288, -.445, y) * ss(.773, .935, z) * ss(1.234, 1.115, z)
    fold = edge(z, [(.849, .304), (.934, .314), (.947, .351),
                    (1.047, .342), (1.09, .355), (1.167, .318)])
    C = blend(C, COL['white'], shoulder * ss(.065, .013, np.abs(x - fold)))
    C = blend(C, COL['shadow'], shoulder * ss(.019, .005, np.abs(x - fold + .028)))
    # 腿の内側を走る差し毛と腰から下腹への切り替え。
    tufts = edge(z, [(.686, .162), (.886, .169), (.927, .209), (.951, .177),
                     (1.001, .217), (1.058, .172), (1.159, .082)])
    inner = ss(tufts + .008, tufts - .006, x) * ss(1.173, 1.102, z) * ss(.541, .71, y)
    C = blend(C, COL['silver'], .97 * inner)
    C = blend(C, COL['grey'], inner * ss(.142, .034, x) * ss(1.06, .823, z) * .28)
    C = blend(C, COL['white'], inner * ss(.071, .16, x) * ss(.815, .992, z))
    C = blend(C, COL['shadow'], .69 * ss(.015, .003, np.abs(x - .133 - .102 * (1 - z)))
              * ss(.51, .676, y) * ss(.646, .879, z) * ss(1.089, .959, z))
    # 白い足袋の境目。膝裏には三角の折れ込みを作る。
    edge_z = edge(leg, [(-.16, .705), (-.081, .591), (-.029, .644), (.021, .561),
                        (.083, .686), (.141, .731)])
    edge_z += .021 * np.sin(20 * y) - .122 * rear
    hock = ss(.564, .707, y) * ss(.768, .514, z)
    edge_z += hock * (.037 + .025 * np.cos(47 * leg))
    sock = ss(edge_z + .009, edge_z - .007, z)
    white = blend(COL['white'], COL['silver'], .6 * ss(-.04, -.109, leg) + .6 * ss(.03, .86, ny))
    C = blend(C, white, sock)
    for i, (z0, start) in enumerate(((.461, -.121), (.361, -.114), (.262, -.042))):
        u = ss(start, .025, leg)
        h = z0 + .46 * np.abs(leg - .024) - .044 * ss(.004, -.099, leg)
        if i == 2:
            h = z0 - .28 * np.abs(leg - .071)
        h += .02 * np.cos((y + .032) * 17) - .062 * rear
        d = (.024 - .007 * rear) * u
        C = blend(C, COL['indigo'], ss(d + .005, d - .004, np.abs(z - h)) *
                  ss(.004, .012, d) * (1 - rear * ss(.33, .82, ny)) * sock)
    C = hair_streaks(C, x, z, ss(.44, .65, y) * 1.5, (
        (.122, 1.24, .2, 1.017, .008, .013), (.184, 1.11, .303, .85, .032, .014),
        (.181, .934, .234, .787, .012, .008), (.235, .76, .3, .538, .014, .012),
        (.31, .523, .269, .321, -.034, .012), (.258, .46, .229, .21, .013, .01)))
    # 脚の内側は青みを帯びた影、外側は白い反射を残す。
    inset = ss(.002, -.123, leg) * ss(.781, .415, z)
    C = blend(C, COL['shadow'], .71 * inset)
    C = blend(C, COL['grey'], .16 * ss(.23, .093, x) * ss(.59, .91, z)
              * ss(1.147, .974, z) * ss(.483, .74, y))
    # 白い飛節の下に、足の曲がりに沿う銀鼠の三角の影を入れる。
    fold = edge(leg, [(-.144, .43), (-.07, .364), (-.034, .416), (-.03, .34),
                      (.012, .377), (.059, .353), (.092, .3)])
    C = blend(C, COL['grey'], ss(fold + .011, fold - .004, z) * hock * .65)
    C = blend(C, COL['shadow'], ss(.011, .002, np.abs(z - fold)) * hock * .64)
    C = blend(C, COL['white'], ss(fold - .005, fold + .03, z) * hock * sock * .94)
    C = blend(C, COL['white'], .96 * ss(.003, .049, leg) * ss(.7, .489, z)
              * rear * ss(.023, .769, ny))
    for px, py, span in PAWS:
        pad = np.hypot((x - px + .016) / .091, (y - py - .147) / .095)
        for i in (-1, 0, 1):
            pad = np.minimum(pad, np.hypot((x - px - span * i) / .043, (y - py - .017 * abs(i)) / .069))
        C = blend(C, COL['pad'], ss(1.12, .96, pad) * ss(.059, .024, z))
        # 趾の間に短い切れ目を付け、足を上げた時にも同じ肉球が見える。
        cleft = np.abs(np.abs(x - px) - span * .494)
        split = ss(.014, .002, cleft) * ss(py + .061, py - .038, y)
        C = blend(C, COL['ink'], .8 * split * ss(.184, .152, z) * ss(py - .147, py - .098, y))
        heel = np.hypot((x - px + .023) / .103, (z - .038) / .084)
        back = ss(py + .161, py + .205, y) * ss(py + .32, py + .293, y)
        C = blend(C, COL['lip'], back * ss(1.11, 1., heel))
        C = blend(C, COL['pad'], back * ss(1., .88, heel))
    return C


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    if part == 'body':
        return coat(x, y, z, ny, nz)
    if part == 'head':
        return face(x, y, z, nz)
    if part == 'ruff':
        C = blend(COL['white'], COL['grey'], .63 * ss(.18, -.83, nz))
        border = edge(z, [(1.23, .225), (1.32, .345), (1.472, .426), (1.536, .392),
                          (1.571, .416), (1.62, .365), (1.654, .389), (1.739, .324)])
        C = blend(C, COL['indigo'], ss(border - .006, border + .004, x))
        C = blend(C, COL['navy'], .9 * ss(-.16, -.73, nz) * ss(.19, .295, x))
        return blend(C, COL['ink'], .44 * ss(.54, .15, np.abs(ny)) * ss(.225, .362, x))
    if part == 'nose':
        C = blend(COL['nose'], np.array([.339, .329, .299]), ss(.116, .78, nz))
        return blend(C, COL['ink'], ss(1.12, .69, ((x - .035) / .013) ** 2 +
                                             ((z - 1.486) / .009) ** 2))
    if part == 'jaws':
        lip = 1.296 + .062 * ss(.082, .168, x)
        C = blend(COL['silver'], COL['white'], ss(1.24, 1.295, z))
        C = blend(C, COL['lip'], ss(lip - .005, lip + .003, z))
        return blend(C, COL['tongue'], ss(-1.054, -1.016, y) * ss(1.313, 1.336, z)
                     * ss(.114, .09, x) * ss(.15, .7, nz))
    if part in ('fangs', 'lower'):
        ivory = blend(COL['teeth'], np.array([.61, .422, .35]), .75 * ss(-.64, .25, ny - nx * .46))
        if part == 'fangs':
            gum = ss(1.401, 1.417, z - .042 * ss(.088, .162, x))
        else:
            gum = ss(1.316, 1.297, z - .047 * ss(.074, .17, x))
        return blend(ivory, COL['lip'], .92 * gum)
    if part == 'claws':
        C = blend(COL['claw'], COL['rose'], ss(.575, .974, nz) * .62)
        C = blend(C, COL['lip'], .48 * ss(.56, .96, np.abs(nx)))
        return blend(C, np.array([.24, .086, .21]), .83 * ss(.29, -.45, nz))
    if part == 'bib':
        C = blend(COL['grey'], COL['silver'], ss(-.77, .5, nz))
        C = blend(C, COL['white'], .43 * ss(-.65, -.744, y))
        C = blend(C, COL['grey'], .3 * ss(1.097, 1.269, z) * ss(.197, .105, x))
        stripe = polygon(x, z - .072, [
            (-.01, .799), (.115, .884), (.107, .861), (.196, .944), (.163, .871),
            (.1, .79), (.113, .841), (0, .751), (-.01, .751)])
        edge_z = edge(x, [(0, .967), (.062, 1.004), (.089, .997), (.156, 1.071),
                          (.179, 1.026), (.242, 1.11), (.293, 1.133)])
        C = blend(C, COL['navy'], .81 * ss(.019, .002, np.abs(z - edge_z)) * ss(-.576, -.702, y))
        C = hair_streaks(C, x, z, ss(-.526, -.665, y) * 2.1, (
            (.037, 1.187, .077, .983, .041, .013), (.125, 1.171, .156, 1.052, .016, .009),
            (.21, 1.093, .298, .843, .013, .012), (.158, .873, .188, .767, -.009, .009)))
        C = blend(C, COL['shadow'], ss(-.02, -.53, nz) * .43)
        shadow = edge(x, [(0, 1.092), (.074, 1.158), (.1, 1.146),
                          (.179, 1.215), (.224, 1.19)])
        C = blend(C, COL['grey'], .6 * ss(shadow - .009, shadow + .009, z))
        ends = edge(z, [(.799, .142), (.899, .216), (.971, .219), (1.037, .245),
                        (1.095, .207), (1.156, .241)])
        contour = ss(.017, .003, np.abs(x - ends)) * ss(.764, .884, z) * ss(1.176, 1.06, z)
        C = blend(C, COL['shadow'], .68 * contour)
        return blend(C, COL['indigo'], stripe * ss(-.555, -.612, y))
    if part == 'ears':
        ridge = .221 + .422 * (z - 1.71)
        C = blend(COL['skin'], COL['shadow'], ss(-.009, .004, x - ridge))
        C = blend(C, COL['navy'], .94 * ss(.049, .007, .386 - x - .09 * (2.1 - z)))
        C = blend(C, COL['navy'], ss(.009, .002, np.abs(x - ridge)) * .71)
        C = blend(C, COL['ink'], ss(.19, .78, -nz) * ss(1.901, 1.748, z) * .68)
        v = z + .42 * (x - ridge)
        for c in (1.835, 1.947):
            C = blend(C, COL['indigo'], ss(.023, .013, np.abs(v - c)) * ss(.009, -.004, x - ridge))
        return blend(C, COL['navy'], ss(2.013, 2.028, v))
    if part.startswith('fan'):
        a, m, tip, w = FAN[int(part[-1])]
        axis = np.subtract(tip, a)
        t = (P - a) @ axis / np.dot(axis, axis)
        across = (P - a) @ np.cross(axis, [0, -1, 0]) / np.hypot(axis[0], axis[2])
        v = across / w
        body = blend(COL['grey'], COL['white'], ss(-.7, .289, v + .49 * nz))
        rim = ss(.691, .715, t + .268 * v ** 2)
        C = blend(body, COL['indigo'], rim)
        return blend(C, COL['navy'], .96 * ss(.734, .391, np.abs(ny)))
    if part == 'mane':
        base = blend(COL['grey'], COL['ice'], ss(-.55, .51, nz))
        C = blend(base, COL['white'], ss(-.26, .51, nz) * ss(1.382, 1.638, z))
        C = blend(C, COL['shadow'], .78 * ss(.1, -.57, nz) * ss(.012, .23, x))
        C = blend(C, COL['skin'], ss(.25, .358, x) * ss(1.5, 1.364, z))
        C = hair_streaks(C, x, z, ss(-.312, -.094, y) * 1.22, (
            (.044, 1.81, .137, 1.534, .005, .012),
            (.077, 1.728, .228, 1.478, .038, .012),
            (.097, 1.718, .339, 1.539, .013, .011),
            (.119, 1.642, .35, 1.394, .041, .011)))
        fringe = 1.877 + .047 * ss(.008, .126, x) - .015 * np.abs(nx)
        C = blend(C, COL['skin'], ss(-.22, -.428, y))
        C = blend(C, COL['grey'], .81 * ss(.23, .304, x) * ss(1.59, 1.421, z))
        C = blend(C, COL['indigo'], ss(fringe - .009, fringe + .007, z))
        C = blend(C, COL['navy'], ss(.81, .97, nx) * .61)
        return blend(C, COL['navy'], ss(-.53, -.87, nz) * .52 * ss(.09, .17, x))
    if part.startswith('plate'):
        _, base, _, height = PLATES[int(part[-1])]
        C = blend(COL['ice'], COL['shadow'], ss(.003, .042, x))
        chevron = (z - base) / height + 6.94 * x
        C = blend(C, COL['indigo'], ss(.739, .786, chevron))
        return blend(C, COL['ink'], ss(.82, 1.02, chevron) * .63 + .38 * ss(.36, .86, nx))
    if part == 'tail':
        return tail_paint(P, nx, nz)
    return C


def tail_paint(P, nx, nz):
    # 曲線上の最近点の弧長で巻くと、折り返す部分も縞の間隔がそろう。
    distance = np.zeros(len(P))
    nearest = np.full(len(P), np.inf)
    path = TAIL_PATH[:, :3]
    for a, b, start, stop in zip(path, path[1:], TAIL_DIST, TAIL_DIST[1:]):
        axis = b - a
        s = np.clip((P - a) @ axis / (axis @ axis), 0, 1)
        r = np.sum((P - a - axis * s[:, None]) ** 2, axis=1)
        distance = np.where(r < nearest, start + s * (stop - start), distance)
        nearest = np.minimum(r, nearest)
    fold = .023 * np.abs(nz) + .012 * nx
    bend = np.cos((distance + .046) * np.pi / RING_STEP)
    offset = distance + fold * bend - .037
    C = blend(COL['white'], COL['grey'], .89 * ss(-.04, -.77, nz))
    C = blend(C, COL['navy'], .53 * ss(-.713, -.971, nz))
    stripe = np.abs((offset % RING_STEP) - .5 * RING_STEP)
    C = blend(C, COL['indigo'], ss(.029, .018, stripe))
    C = blend(C, COL['indigo'], ss(-.207, -.193, distance - TAIL_DIST[-1] + .028 * nz))
    return blend(C, COL['navy'], .26 * ss(-.29, -.88, nz))
