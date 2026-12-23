"""黒い魔獣。右の巻き角、左の折れ角、節の続く背と鉤爪。"""
import numpy as np

import fire
from fire import MOTION, Ridge, ARM, LEG, TAIL, WING
from sculpt import Part, rot, spline, smoothstep as ss


NAME = 'zod_ssr'
CRISP = True
EXTRA = {'glow': .32, 'dim': .73, 'bound': 2.05}
SHADE = (.40, .37, .42)
PALETTE = {
    'skin': (32, 31, 36), 'spine': (60, 57, 62),
    'mouth': (45, 17, 17), 'tongue': (103, 39, 38), 'tooth': (131, 77, 56),
    'horn': (180, 148, 117), 'tip': (141, 125, 108), 'nail': (30, 28, 34),
    'wing_in': (19, 18, 25), 'wing_out': (54, 52, 62),
}

# 共通の立ち姿で腕を前に出し、左右の翼を肩より高い位置で広げる。
BONES = {
    **fire.BONES,
    'head': ('neck', (0, -.112, 1.724), (0, -.360, 1.771)),
    'jaw': ('head', (0, -.169, 1.689), (0, -.385, 1.607)),
    'clavL': ('chest', (.100, .025, 1.416), (.305, .051, 1.438)),
    'armL': ('clavL', (.305, .051, 1.438), (.489, -.074, 1.220)),
    'foreL': ('armL', (.489, -.074, 1.220), (.551, -.175, 1.268)),
    'handL': ('foreL', (.551, -.175, 1.268), (.560, -.300, 1.077)),
    'thighL': ('hips', (.18, .025, .800), (.334, -.119, .470)),
    'shinL': ('thighL', (.334, -.119, .470), (.402, .053, .160)),
    'footL': ('shinL', (.402, .053, .160), (.407, .074, .060)),
    'toeL': ('footL', (.407, .074, .060), (.454, -.339, .045)),
    'tail1': ('hips', (0, .485, .555), (.020, .668, .467)),
    'tail2': ('tail1', (.020, .668, .467), (.111, .852, .424)),
    'tail3': ('tail2', (.111, .852, .424), (.243, .980, .461)),
    'tail4': ('tail3', (.243, .980, .461), (.407, 1.054, .55)),
    'tail5': ('tail4', (.407, 1.054, .55), (.633, 1.131, .704)),
    'wingAL': ('chest', (.397, .232, 1.526), (.576, .329, 1.700)),
    'wingBL': ('wingAL', (.576, .329, 1.700), (.821, .316, 1.846)),
    'wing1L': ('wingBL', (.873, .308, 1.766), (1.485, .060, 1.122)),
    'wing2L': ('wingBL', (.841, .324, 1.744), (.902, .202, 1.030)),
    'wing3L': ('wingBL', (.758, .346, 1.732), (.485, .362, 1.122)),
}
BONE_R = {
    **fire.BONE_R,
    'chest': .193, 'clav': .121, 'arm': .121, 'fore': .096, 'hand': .115,
    'thigh': .15, 'shin': .096, 'toe': .085,
    'wingA': .105, 'wingB': .126, 'wing1': .147, 'wing2': .132, 'wing3': .130,
    'tail1': .150, 'tail2': .130, 'tail3': .108, 'tail4': .085, 'tail5': .079,
}

# 太い足指は内側から順に短くし、足の甲から爪へ向けて扇形に開く。
TOES = ((.338, -.262, -.014, .95), (.417, -.291, .009, 1.04),
        (.493, -.281, .033, .99), (.565, -.243, .054, .88))
# 手のひらから中節、末節、爪の先。親指がほかの指と向き合う。
FINGERS = (
    ((.498, -.192, 1.253), (.447, -.222, 1.209), (.434, -.227, 1.142), (.466, -.211, 1.078)),
    ((.513, -.223, 1.274), (.509, -.295, 1.203), (.505, -.315, 1.120), (.482, -.271, 1.051)),
    ((.566, -.225, 1.268), (.582, -.301, 1.197), (.574, -.314, 1.109), (.526, -.262, 1.040)),
    ((.609, -.201, 1.244), (.642, -.275, 1.189), (.652, -.285, 1.106), (.599, -.244, 1.040)),
)


def torso():
    b = Part('body', voxel=.007, tris=1956)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'head'] + LEG
    b.ball((0, .048, .755), (.232, .208, .234), k=.044)
    b.ball((0, -.084, .823), (.163, .138, .238), k=.047)
    b.ball((0, .005, 1.030), (.205, .165, .265), k=.062)
    b.ball((0, .012, 1.302), (.264, .207, .253), k=.065)
    # 胸骨の左右をくっきり分け、鎖骨の下で腕の付け根に流す。
    b.ball((.133, -.149, 1.342), (.138, .099, .131), rot(-10, 9, 7), k=.027, mirror=True)
    b.ball((.133, -.180, 1.404), (.137, .076, .060), rot(0, 12, 7), k=.014, mirror=True)
    b.cone((.033, -.171, 1.477), (.250, -.116, 1.42), .051, .036, k=.023, mirror=True)
    b.cone((.128, .054, .974), (.203, .079, 1.316), .073, .094, k=.051, mirror=True)
    b.ball((.120, .124, 1.336), (.127, .112, .175), rot(4, 15, -8), k=.035, mirror=True)
    b.ball((.066, .149, 1.112), (.067, .063, .230), rot(0, 6, 0), k=.025, mirror=True)
    # みぞおちから腰へ縦に走る筋。下腹は同じ黒い皮で覆う。
    for x, z, rx, rz in ((.059, 1.178, .060, .065), (.055, 1.085, .056, .059),
                         (.049, .983, .050, .080)):
        b.ball((x, -.160, z), (rx, .056, rz), rot(0, 7, 0), k=.023, mirror=True)
    b.cone((.042, -.174, .814), (.140, -.124, 1.203), .047, .051, k=.026, mirror=True)
    b.cone((.042, -.183, .729), (.192, -.065, .953), .044, .049, k=.020, mirror=True)
    # 首の左右に厚い僧帽筋。あごの下は短く詰める。
    b.chain([(0, .040, 1.385, .193), (0, .013, 1.529, .166),
             (0, -.050, 1.644, .143), (0, -.108, 1.756, .129)], n=4, k=.030)
    b.cone((.076, .042, 1.542), (.289, .038, 1.423), .124, .093, k=.030, mirror=True)
    b.cone((.088, -.088, 1.644), (.231, -.076, 1.465), .070, .065, k=.033, mirror=True)
    b.cone((.101, -.111, 1.611), (.145, -.183, 1.438), .048, .030, k=.018, mirror=True)
    # 腿の大きな二本の稜と、曲げた膝の皿。
    b.ball((.269, .008, .689), (.166, .172, .237), rot(23, -24, 0), k=.050, mirror=True)
    b.cone((.205, .017, .763), (.335, -.111, .471), .151, .121, k=.034, mirror=True)
    b.ball((.314, -.071, .625), (.138, .148, .208), rot(26, -25, 0), k=.036, mirror=True)
    b.ball((.260, -.164, .659), (.075, .091, .189), rot(27, -21, -5), k=.016, mirror=True)
    b.ball((.372, -.116, .619), (.076, .112, .177), rot(33, -20, -8), k=.014, mirror=True)
    b.box((.342, -.136, .459), (.112, .124, .102), rot(26, -16, 0), round=.079, k=.022, mirror=True)
    b.cone((.340, -.107, .441), (.401, .054, .164), .106, .074, k=.034, mirror=True)
    b.ball((.367, .021, .330), (.100, .095, .151), rot(-28, -10, 0), k=.022, mirror=True)
    b.cone((.401, .047, .173), (.425, -.141, .095), .081, .092, k=.022, mirror=True)
    b.ball((.400, .080, .092), (.101, .100, .091), k=.024, mirror=True)
    b.ball((.439, -.119, .076), (.140, .128, .066), rot(0, 0, 14), k=.024, mirror=True)
    foot = Part('toenails', voxel=.0038, tris=312)
    foot.bones = LEG
    for x, y, dx, s in TOES:
        b.cone((.419 + (x - .438) * .64, -.068, .105), (x, y, .054),
               .049, .047 * s, k=.008, mirror=True)
        b.ball((x - .27 * dx, y + .045, .064), (.047 * s, .061, .055), k=.008, mirror=True)
        foot.chain([(x, y + .014, .057, .031 * s), (x + dx * .23, y - .029, .059, .034 * s),
                    (x + dx * .70, y - .076 * s, .043, .025 * s), (x + dx, y - .107 * s, .019, .004)],
                   n=3, k=.003, mat='tip', mirror=True)
    return [b, foot]


def arms():
    a = Part('arms', voxel=.005, tris=1056)
    a.bones = ['chest'] + ARM
    a.ball((.291, -.003, 1.418), (.137, .157, .144), rot(10, 25, -8), k=.029, mirror=True)
    a.cone((.296, .005, 1.412), (.477, .087, 1.233), .121, .087, k=.036, mirror=True)
    a.ball((.376, -.043, 1.320), (.106, .096, .147), rot(-12, -42, 0), k=.023, mirror=True)
    a.ball((.390, .096, 1.336), (.096, .101, .147), rot(9, -41, -4), k=.028, mirror=True)
    a.cone((.469, .053, 1.251), (.548, -.154, 1.265), .089, .073, k=.019, mirror=True)
    a.ball((.498, -.036, 1.255), (.104, .138, .108), rot(-8, 0, 20), k=.024, mirror=True)
    a.cone((.499, .020, 1.285), (.563, -.158, 1.319), .060, .056, k=.022, mirror=True)
    a.ball((.550, -.186, 1.258), (.102, .107, .076), rot(22, 1, 1), k=.024, mirror=True)
    c = Part('talons', voxel=.0033, tris=272)
    c.bones = a.bones
    for base, mid, end, tip in FINGERS:
        a.chain([(*base, .041), (*mid, .034), (*end, .027)], n=3, k=.010, mirror=True)
        a.ball(mid, (.036, .038, .037), k=.008, mirror=True)
        c.chain([(*mid, .015), (*end, .031), (*tip, .0035)], n=4, k=.004, mat='nail', mirror=True)
    return [a, c]


def face():
    h = Part('head', voxel=.0033, tris=870, bone='head')
    # 額と頬骨を結ぶくさび形の頭蓋。耳の代わりに頬に短い毛束がある。
    h.add(Ridge([
        (0, -.327, 1.765), (.050, -.316, 1.829), (.114, -.279, 1.791),
        (.128, -.252, 1.751), (.123, -.205, 1.696), (.089, -.263, 1.703),
        (0, -.303, 1.717), (.157, -.174, 1.775), (.146, -.138, 1.865),
        (.103, -.146, 1.902), (.041, -.190, 1.926), (0, -.084, 1.931),
        (.103, -.053, 1.892), (.137, -.004, 1.794), (.084, .031, 1.761),
        (0, .013, 1.695), (.096, -.118, 1.666),
    ], .010, True))
    h.add(Ridge([
        (0, -.346, 1.807), (.030, -.301, 1.830), (.042, -.233, 1.900),
        (0, -.151, 1.984), (.032, -.088, 1.898), (0, .001, 1.890),
        (0, -.245, 1.802),
    ], .004, True), k=.008)
    for x, y, z, dx, dz in ((.128, -.207, 1.781, .043, -.004),
                             (.121, -.207, 1.749, .057, -.017),
                             (.114, -.192, 1.719, .058, -.039),
                             (.102, -.169, 1.692, .044, -.058)):
        h.cone((x, y, z), (x + dx, y + .087, z + dz), .042, .005, k=.011, mirror=True)
    # 彫りの深い目のくぼみ。眉間へ向けて眼窩の上縁を下げる。
    h.ball((.077, -.311, 1.786), (.069, .046, .039), rot(0, -19, 25), cut=True, k=.009, mirror=True)
    h.add(Ridge([
        (.013, -.333, 1.797), (.034, -.348, 1.806), (.077, -.324, 1.821),
        (.117, -.289, 1.853), (.137, -.209, 1.873), (.134, -.154, 1.887),
        (.110, -.197, 1.896), (.043, -.258, 1.880), (.029, -.302, 1.842),
        (.064, -.288, 1.799), (.124, -.269, 1.817),
    ], .007), k=.011, mirror=True)
    # 短い鼻面。口角が高く、中央は歯にかぶさる。
    h.add(Ridge([
        (0, -.420, 1.692), (.042, -.409, 1.693), (.076, -.376, 1.698),
        (.098, -.328, 1.709), (.115, -.277, 1.734), (.079, -.273, 1.772),
        (.032, -.337, 1.779), (0, -.356, 1.781), (.079, -.376, 1.737),
        (.035, -.409, 1.736), (0, -.423, 1.718), (0, -.268, 1.712),
    ], .007, True), k=.012)
    h.cone((.011, -.414, 1.705), (.076, -.363, 1.753), .013, .015, k=.006, mirror=True)
    h.cone((0, -.424, 1.711), (0, -.349, 1.791), .013, .012, k=.009)
    h.cone((.032, -.400, 1.705), (.085, -.350, 1.741), .012, .016, k=.005, mirror=True)
    h.ball((.038, -.412, 1.720), (.012, .014, .006), rot(0, -33, 29), k=.003, mirror=True, cut=True)
    h.ball((0, -.323, 1.700), (.091, .083, .029), rot(9, 0, 0), k=.005, mat='mouth')
    e = Part('eyes', voxel=.0020, tris=116, bone='head')
    e.ball((.071, -.300, 1.790), (.035, .020, .019), rot(0, -22, 28), mirror=True)
    # 下顎の奥に蝶番を埋め、歯の内側に暗い歯茎と舌を入れる。
    j = Part('jaw', voxel=.0038, tris=248, bone='jaw', soft=.003)
    j.add(Ridge([
        (.047, -.402, 1.602), (.070, -.375, 1.612), (.101, -.304, 1.649),
        (.134, -.185, 1.714), (.109, -.123, 1.707), (.098, -.133, 1.654),
        (.086, -.239, 1.585), (.065, -.331, 1.542), (0, -.365, 1.505),
        (0, -.402, 1.551), (0, -.187, 1.599),
    ], .007, True))
    j.ball((0, -.372, 1.578), (.073, .046, .026), k=.008)
    j.ball((0, -.374, 1.543), (.056, .041, .031), k=.006)
    j.ball((0, -.303, 1.624), (.089, .091, .027), rot(14, 0, 0), mat='mouth', k=.005)
    j.ball((0, -.290, 1.646), (.066, .081, .016), rot(12, 0, 0), mat='tongue', k=.004)
    t = Part('upper_teeth', voxel=.0025, tris=212, bone='head')
    u = Part('lower_teeth', voxel=.0025, tris=178, bone='jaw')
    # 上下で位置をずらし、犬歯と奥歯の長さにも差をつける。
    for x, y, z, r, length in (
        (.013, -.402, 1.692, .014, .063), (.040, -.393, 1.693, .014, .054),
        (.064, -.369, 1.700, .016, .080), (.078, -.338, 1.707, .014, .065),
        (.086, -.307, 1.718, .014, .065), (.094, -.277, 1.726, .012, .053),
    ):
        t.cone((x, y, z), (x * .90, y + .013, z - length), r, .002, k=.002, mat='tooth', mirror=True)
    for x, y, z, r, length in (
        (.012, -.388, 1.600, .014, .051), (.034, -.382, 1.601, .014, .057),
        (.052, -.359, 1.606, .014, .059), (.064, -.324, 1.622, .014, .062),
        (.077, -.290, 1.638, .013, .057), (.090, -.260, 1.656, .012, .041),
    ):
        u.cone((x, y, z), (x * 1.04, y - .005, z + length), r, .002, k=.002, mat='tooth', mirror=True)
    return [h, e, j, t, u]


# 画面左の一本だけが大きく前に巻く。下向きの部分も太さを保つ。
HORN = [
    (.100, -.112, 1.846, .084), (.185, -.085, 1.933, .092),
    (.267, -.096, 1.972, .098), (.346, -.169, 1.977, .112),
    (.381, -.280, 1.888, .112), (.399, -.389, 1.832, .098),
    (.449, -.459, 1.845, .086), (.529, -.518, 1.945, .052),
    (.582, -.544, 2.038, .003),
]


def horns():
    h = Part('horn', voxel=.0042, tris=416, bone='head', only='R')
    h.chain(HORN, n=6, k=.006, mat='horn')
    s = Part('stump', voxel=.0037, tris=144, bone='head', only=True)
    s.cone((.084, -.121, 1.842), (.177, -.093, 1.921), .083, .078, k=.009)
    s.block((.173, -.102, 1.913), (.071, .067, .057), rot(-7, 46, -14), chip=.40, seed=8, k=.007)
    s.box((.213, -.098, 1.951), (.129, .131, .054), rot(-6, 36, -17), round=.010,
          cut=True, mat='tip', k=.004)
    s.ball((.119, -.140, 1.925), (.022, .022, .032), cut=True, k=.003)
    s.ball((.197, -.090, 1.878), (.021, .022, .029), cut=True, k=.003)
    s.block((.166, -.153, 1.901), (.043, .027, .032), rot(12, 31, 40), chip=.45, seed=5, k=.011)
    return [h, s]


# 尾の根は腰に沿わせ、先へ行くほど横に反らせる。
TAIL_LINE = [
    (0, .103, .812, .170), (0, .301, .702, .150), (0, .449, .597, .137),
    (.020, .668, .467, .125), (.111, .852, .424, .107), (.243, .980, .461, .090),
    (.407, 1.054, .55, .064), (.532, 1.098, .610, .048), (.610, 1.129, .676, .027),
]


def back():
    t = Part('tail', voxel=.007, tris=446, only=True)
    t.bones = ['hips', 'spine'] + TAIL
    t.chain(TAIL_LINE, n=5, k=.013)
    c = Part('tailhorn', voxel=.0038, tris=120, bone='tail5', only=True)
    c.chain([(.463, 1.075, .573, .045), (.565, 1.112, .629, .048),
             (.633, 1.131, .704, .030), (.723, 1.158, .791, .003)], n=4, k=.006, mat='tip')
    c.cone((.544, 1.110, .604), (.647, 1.152, .643), .022, .003, k=.006, mat='tip')
    # 低い骨板を後頭部から腰まで並べる。尾に入ると細かい鱗に変わる。
    s = Part('scutes', voxel=.0048, tris=284, only=True)
    s.bones = ['hips', 'spine', 'chest', 'neck', 'head'] + TAIL
    for z, y, w, tilt in (
        (1.827, .032, .027, 19), (1.762, .056, .035, 32),
        (1.699, .091, .041, 33), (1.630, .128, .044, 25),
        (1.553, .170, .044, 21), (1.472, .199, .049, 16),
        (1.384, .218, .051, 6), (1.297, .225, .049, 0),
        (1.211, .215, .045, -5), (1.130, .205, .045, -3),
        (1.048, .201, .043, 3), (.966, .211, .045, 13),
        (.888, .251, .046, 36), (.822, .327, .045, 49), (.760, .410, .042, 52),
    ):
        s.ball((0, y, z), (w * 1.08, .044, .053), rot(tilt, 0, 0),
               k=.006, mat='spine')
        s.cone((0, y + .015, z), (0, y + .047, z + .038), w * .61, .010,
               k=.008, mat='spine')
    return [t, c, s]


# 手首から四本の支柱が放射状に広がる。前縁には短い爪。
WRIST = (.821, .316, 1.846)
LEADING = [(.805, .320, 1.835), (.655, .331, 1.748), (.488, .330, 1.678),
           (.304, .262, 1.585), (.117, .145, 1.483)]
RIBS = [
    [(.839, .310, 1.839), (1.066, .237, 1.705), (1.286, .119, 1.523),
     (1.431, .014, 1.293), (1.498, -.021, 1.097)],
    [(.828, .313, 1.836), (1.044, .246, 1.604), (1.286, .107, 1.295), (1.402, .042, 1.033)],
    [(.816, .316, 1.834), (.890, .283, 1.563), (.927, .207, 1.275), (.906, .190, 1.017)],
    [LEADING[0], (.655, .366, 1.603), (.565, .373, 1.388), (.485, .362, 1.122)],
]


def wings():
    w = Part('wingbone', voxel=.0055, tris=852)
    w.bones = WING
    w.chain([(*p, r) for p, r in zip([WRIST] + LEADING[1:], (.041, .035, .039, .051, .067))],
            n=4, k=.009, mirror=True)
    for path, r in zip(RIBS, (.021, .019, .026, .020)):
        w.chain([(*p, s) for p, s in zip(path, np.linspace(r * 1.4, .008, len(path)))],
                n=4, k=.006, mirror=True)
    c = Part('winghook', voxel=.0029, tris=92)
    c.bones = WING
    c.chain([(.821, .318, 1.854, .022), (.798, .320, 1.891, .020), (.744, .319, 1.919, .003)],
            n=4, k=.005, mirror=True, mat='tip')
    return [w, c]


def parts():
    return torso() + arms() + face() + horns() + back() + wings()


def sheets():
    webs = []
    common = dict(out='wing_out', inn='wing_in', facing=(0, 1, 0), bones=WING)
    # 支柱の先端から手首に向かって張る。下縁を半楕円にし、谷を深く丸く保つ。
    # 両端の接線をそれぞれの支柱へ傾け、斜めの支柱の手前で膜が折り返さないようにする。
    for i, (height, sag, slope, bend, nu) in enumerate((
        (.100, .012, -.25, .00, 4), (.189, .047, -.32, .58, 9), (.302, .049, .19, .45, 9)
    )):
        a, b = RIBS[i][::-1], RIBS[i + 1][::-1]
        arch = []
        for theta in np.linspace(0, np.pi, 11):
            u = .5 - .5 * np.cos(theta)
            p = (1 - u) * np.array(a[0]) + u * np.array(b[0])
            dx = height * (slope - bend * np.cos(theta) ** 3)
            arch.append(p + np.sin(theta) * np.array([dx, sag * .56, height]))
        webs.append(dict(name=f'web{i + 1}', a=a, b=b, top=arch, scallop=0, sag=sag,
                         res=(nu, 7), **common))
    base = [LEADING[-1], (.150, .186, 1.432), (.205, .182, 1.383)]
    webs.append(dict(name='web4', a=RIBS[-1], b=base, top=LEADING, scallop=.512, sag=.030,
                     res=(5, 7), **common))
    return webs


# 各点を角や尾の中心線上の長さに変換。曲線の向きが変わっても節が一周する。
def _along(path):
    p = spline(path, 8)
    d = np.diff(p[:, :3], axis=0)
    lengths = np.linalg.norm(d, axis=1)
    tangents = d / lengths[:, None]
    offsets = np.r_[0, np.cumsum(lengths)]
    from scipy.spatial import cKDTree
    tree = cKDTree(p[:, :3])

    def sample(q):
        _, idx = tree.query(q)
        axis = tangents[np.minimum(idx, len(tangents) - 1)]
        return offsets[idx] + np.einsum('ij,ij->i', axis, q - p[idx, :3])
    return sample


_horn_s = _along(HORN)
_tail_s = _along(TAIL_LINE)


def _mix(c, target, f):
    return c + (np.array(target) / 255 - c) * np.clip(f, 0, 1)[:, None]


def _ridges(s):
    return ss(.24, .04, np.abs((s + .5) % 1 - .5))


def displace(part, P, N):
    if part == 'horn':
        s = _horn_s(P)
        return (.0014 * np.sin(s * 215) - .0010 * _ridges(s * 37)) * ss(.91, .72, s)
    if part == 'tail':
        s = _tail_s(P)
        return (.005 * (1 - (s * 16) % 1) - .003 * _ridges(s * 16)) * ss(1.26, .82, s)
    return np.zeros(len(P))


def _hide(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    # 暖色は皮膚の凹凸の高い所にだけ残す。
    high = ss(-.15, .91, nz - .26 * ny)
    rear = ss(.030, .195, y) * ss(-.30, .5, ny)
    c = _mix(C, (14, 12, 18), .75 * ss(.19, -.55, nz))
    c = _mix(c, (60, 55, 59), .42 * high + .50 * rear)
    c = _mix(c, (14, 13, 18), .61 * ss(.48, .71, noise(P * 15)))
    c = _mix(c, (70, 67, 74), .23 * ss(.63, .82, noise(P * 27 + 5)))
    if part == 'body':
        # 大胸筋と腹直筋の間の暗い割れ目。腿の筋と同様、皮膚の向きに沿わせる。
        grain = noise(P * 25)
        tendon = x + .37 * (z - .65) + .020 * np.sin(z * 17 + x * 21)
        creases = _ridges(tendon * 25 + grain * .55) * ss(.165, .245, x) * ss(.441, .556, z) * ss(.867, .762, z)
        c = _mix(c, (9, 7, 12), .74 * creases * ss(-.03, -.16, y))
        line = ss(.029, .006, x) * ss(.804, 1.081, z) * ss(1.526, 1.435, z)
        pec = ss(.029, .006, np.abs(z - 1.364 - .072 * np.cos(9 * x))) * ss(.032, .119, x)
        quad = ss(.016, .004, np.abs(x - .32 + .48 * (z - .632))) * ss(.451, .546, z) * ss(.816, .727, z)
        c = _mix(c, (9, 7, 12), (.87 * line + .49 * pec + .65 * quad) * ss(-.088, -.177, y))
        c = _mix(c, (11, 9, 12), .54 * ss(-.06, -.18, y) * ss(1.23, 1.13, z) * ss(.73, .90, z))
        c = _mix(c, (84, 81, 87), .53 * ss(.056, .196, y) * ss(.745, 1.09, z))
        c = _mix(c, (10, 9, 12), .62 * ss(.105, .220, y) * ss(.085, .031, x))
        foot = ss(.190, .113, z) * ss(-.06, -.188, y)
        joint = _ridges(15 * (y + .053 * np.cos(18 * (x - .407))))
        c = _mix(c, (13, 11, 16), foot * (.28 + .52 * joint))
    if part == 'arms':
        c = _mix(c, (16, 14, 20), .49 * ss(-.21, -.096, y))
        c = _mix(c, (47, 46, 54), .29 * ss(-.13, -.24, y))
        seam = x + .87 * z + .067 * np.sin(15 * z + 4 * x)
        bands = _ridges(27 * seam + .46 * noise(P * 30))
        c = _mix(c, (8, 7, 10), .74 * bands * ss(.0, -.11, y) * ss(1.25, 1.33, z))
    return c


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part in ('body', 'arms'):
        return _hide(part, P, N, C, noise)
    if part == 'head':
        c = _mix(C, (76, 73, 85), .53 * ss(-.06, .87, nz - .52 * ny))
        # 額から眉間への稜と、それを縁取る暗い溝。
        ridge = x - (.009 + .25 * (z - 1.79))
        front = ss(-.193, -.275, y)
        c = _mix(c, (23, 21, 28), .89 * ss(.010, .001, abs(ridge)) * ss(1.789, 1.825, z))
        c = _mix(c, (87, 83, 95), .65 * ss(.012, .001, x) * ss(1.795, 1.86, z))
        eye = np.hypot((x - .071) / .057, (z - 1.785 - (x - .071) * .34) / .030)
        c = _mix(c, (11, 4, 11), ss(1.4, .79, eye) * front)
        bridge = ss(-.304, -.386, y) * ss(1.686, 1.715, z)
        c = _mix(c, (83, 80, 91), .66 * bridge * ss(-.28, .70, nz - ny * .55))
        fold = _ridges((z - .62 * x + .013 * noise(P * 58)) * 46)
        c = _mix(c, (17, 14, 21), .52 * bridge * fold)
        nose = np.hypot((x - .038) / .014, (z - 1.720 - .63 * (x - .038)) / .006)
        c = _mix(c, (9, 6, 10), ss(1.4, .65, nose) * ss(-.376, -.407, y))
        c = _mix(c, (19, 12, 18), .83 * ss(1.693, 1.674, z - .27 * (y + .418)))
        return _mix(c, (35, 27, 32), .34 * ss(.48, .68, noise(P * 31)))
    if part == 'eyes':
        a = (x - .073) * .88 + (y + .304) * .47
        v = z - 1.789 - .30 * a
        c = _mix(C, (255, 28, 17), ss(.024, .004, np.hypot(a * .46, v)))
        c = _mix(c, (255, 84, 49), .8 * ss(.014, .003, np.hypot(a, v + .006)))
        c = _mix(c, (54, 6, 10), ss(.005, .002, abs(a + .005)) * ss(-.012, .002, v))
        c = _mix(c, (255, 226, 184), ss(.008, .002, np.hypot(a - .006, v - .001)))
        return _mix(c, (16, 3, 8), ss(.013, .022, v) + ss(.024, .040, abs(a)))
    if part == 'jaw':
        return _mix(C, (77, 69, 75), .39 * ss(-.15, -.35, y) * ss(1.606, 1.567, z))
    if part in ('upper_teeth', 'lower_teeth'):
        c = _mix(C, (88, 38, 24), .76 * ss(.04, .77, ny) + .45 * ss(-.39, -.24, y))
        height = z - .30 * (y + .383)
        base = ss(1.660, 1.694, height) if part == 'upper_teeth' else ss(1.627, 1.594, height)
        c = _mix(c, (68, 32, 25), .81 * base)
        stain = noise(P * [149, 121, 57])
        c = _mix(c, (62, 28, 22), .66 * ss(.49, .73, stain))
        return _mix(c, (199, 123, 91), .66 * ss(.48, .78, noise(P * [93, 76, 22])))
    if part == 'horn':
        s = _horn_s(P)
        f = noise(P * 45)
        c = _mix(C, (87, 55, 35), .75 * ss(.16, -.74, nz) + .68 * ss(.17, .063, s))
        c = _mix(c, (232, 204, 168), .46 * ss(.17, .91, nz) + .49 * ss(.744, .96, s))
        return _mix(c, (81, 53, 33), .23 * _ridges(s * 60 + .69 * f) + .21 * ss(.52, .72, f))
    if part == 'stump':
        c = _mix(C, (52, 41, 42), .67 * ss(.24, -.3, nz))
        return _mix(c, (50, 41, 43), .55 * noise(P * 46))
    if part == 'tail':
        c = _mix(C, (81, 78, 82), .83 * ss(-.64, .70, nz))
        f = _tail_s(P) * 16 + noise(P * 31) * .26
        return _mix(c, (16, 14, 17), .74 * _ridges(f) + .24 * noise(P * 18))
    if part == 'scutes':
        c = _mix(C, (19, 16, 21), .90 * ss(.62, -.47, nz))
        return _mix(c, (104, 97, 98), .59 * ss(.39, .81, ny) * ss(.04, .016, abs(x)))
    if part == 'wingbone':
        c = _mix(C, (14, 12, 19), .76 * ss(.61, -.50, nz))
        c = _mix(c, (65, 61, 75), .63 * ss(.24, .89, nz + .34 * ny))
        glint = ss(.86, .996, .93 * ny - .34 * nx + .16 * nz)
        return _mix(c, (138, 130, 140), .79 * glint * ss(.27, .64, x))
    if part in ('toenails', 'tailhorn', 'winghook', 'talons'):
        c = _mix(C, (57, 40, 33), .68 * ss(.15, -.73, nz))
        if part == 'tailhorn':
            c = _mix(c, (46, 38, 40), ss(.552, .475, x))
        return _mix(c, (92, 69, 57), .36 * ss(.47, .74, noise(P * 55)))
    return C


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    if name != 'web4':
        v = 1 - v
    c = np.tile(base, (len(P), 1))
    edge = np.minimum(u, 1 - u)
    c = _mix(c, (11, 9, 16), .82 * ss(.24, .013, edge))
    light = ss(.09, .29, u) * ss(.85, .37, u) * ss(.08, .76, v)
    fold = ss(.137, .038, abs(u - .80 + v * .12))
    if side == 'out':
        c = _mix(c, (149, 145, 143), .60 * light + .42 * fold * v)
    else:
        c = _mix(c, (76, 63, 62), .26 * light + .28 * fold * v)
    c = _mix(c, (12, 11, 18), .26 * noise(P * 10))
    return c, lambda q: noise(q * 15) * .0011 + noise(q * 70) * .0005, np.full(len(P), .68)


def detail(part, HP, HN, Scales, noise):
    if part in ('body', 'arms', 'tail', 'scutes', 'head', 'jaw', 'stump'):
        size = {'body': .016, 'arms': .0135, 'head': .010, 'tail': .023}.get(part, .013)
        scales = Scales(HP, np.full(len(HP), size))

        def skin(q):
            h, cv, tone = scales(q)
            x, y, z = q.T
            if part == 'body':
                # 胸は斜めの横しわ、腿は縦に長い繊維。
                axis = np.stack([x + .40 * (z - .6), y, z], axis=1)
                ribs = noise(axis * [101, 69, 24])
                f = noise(q * [27, 67, 105] + (x * 29)[:, None])
                wr = ribs + (f - ribs) * ss(1.17, 1.30, z)
            elif part == 'arms':
                wr = noise(np.stack([x + z, y, z - x], axis=1) * [63, 52, 19])
            else:
                wr = noise(q * [63, 52, 79])
            amt = .26 if part in ('head', 'jaw') else .36
            return (h * amt + .0068 * wr + .0031 * noise(q * 136),
                    .38 + .62 * cv, .5 * tone + .5 * wr, .71 + .12 * (1 - wr))
        return skin
    if part == 'horn':
        def horn(q):
            s = _horn_s(q)
            f = noise(q * 58)
            grain = _ridges(s * 64 + .39 * f)
            return (.0027 * grain + .0022 * noise(q * 128), 1 - .37 * grain, f, .59 + .1 * f)
        return horn
    if part == 'eyes':
        return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .55))

    def surface(q):
        n = noise(q * [79, 62, 52])
        return .0021 * n, np.ones(len(q)), n, .55 + .16 * n
    return surface


TEXEL = {
    'head': 2.15, 'eyes': 3.20, 'jaw': 1.34, 'horn': 1.37, 'stump': 1.14,
    'tail': .89, 'tailhorn': .95, 'scutes': 1.08, 'wingbone': .78, 'winghook': .87,
    'upper_teeth': 1.21, 'lower_teeth': 1.17, 'toenails': .94,
    **{f'web{i}': .59 for i in range(1, 5)},
}
