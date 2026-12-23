"""タマモノマエ。白狐五頭と紺狐四頭に続く氷色の九尾、左右で色の違う髪と瞳。"""
from functools import lru_cache

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree

import human as H
import fox as F
from fox import MOTION, Loft, displace, rgb, sheets, unit
from sculpt import smoothstep as ss

NAME = 'tamamo_ssr'
CRISP = True
EXTRA = {'bound': 1.85, 'glow': 1.17, 'dim': .46}
SHADE = (.64, .83, .99)
PALETTE = {
    'white': (255, 255, 255), 'skin': (255, 246, 252), 'lilac': (194, 196, 245),
    'ink': (21, 24, 57), 'navy': (31, 37, 89), 'blue': (21, 34, 139),
    'azure': (34, 60, 198), 'cyan': (18, 157, 249), 'frost': (198, 249, 255),
    'gold': (255, 222, 68), 'lamp': (23, 54, 171)
}
COL, mix = H.mixer(PALETTE)
TEXEL = {
    'head': 2.92, 'hair': .55, 'bangs': .76, 'fringe': .82, 'locks': .65, 'ears': .63,
    'ruff': .46, 'crown': .63, 'dress': .99, 'hem': .69, 'legs': .53,
    'sleeve': .69, 'cuff': 1., 'lamp': 1.3, 'fire': .73,
    **{f'fox{i}': .88 for i in range(9)}, **{f'tail{i}': .689 for i in range(9)}
}

# キュービと同じ関節構成。肘は外側、手首は帯の前に寄せる。
BONES = {
    'hips': (None, (0, .02, .813), (0, .02, .94)),
    'spine': ('hips', (0, .02, .94), (0, .02, 1.093)),
    'chest': ('spine', (0, .02, 1.093), (0, .02, 1.296)),
    'neck': ('chest', (0, .018, 1.305), (0, 0, 1.397)),
    'head': ('neck', (0, 0, 1.397), (0, -.01, 1.712)),
    'thighL': ('hips', (.072, .02, .817), (.081, -.033, .473)),
    'shinL': ('thighL', (.081, -.033, .473), (.073, .019, .119)),
    'footL': ('shinL', (.073, .019, .119), (.066, -.099, .036)),
    'clavL': ('chest', (.05, .02, 1.29), (.158, .01, 1.268)),
    'armL': ('clavL', (.158, .01, 1.268), (.209, -.053, 1.104)),
    'foreL': ('armL', (.209, -.053, 1.104), (.086, -.137, 1.014)),
    'handL': ('foreL', (.086, -.137, 1.014), (.0, -.176, .962)),
    'hair1': ('head', (0, .146, 1.471), (0, .203, 1.302)),
    'hair2': ('hair1', (0, .203, 1.302), (0, .218, 1.06)),
    'ear1L': ('head', (.132, .014, 1.71), (.127, .022, 1.89)),
    'ear2L': ('ear1L', (.127, .022, 1.89), (.119, .036, 2.032)),
    'cape1': ('hips', (0, .135, .919), (0, .53, .983)),
    'cape2': ('cape1', (0, .53, .983), (0, .857, 1.123)),
    'crest1': ('chest', (0, .02, 1.245), (.11, -.10, 1.60)),
    'skirtL': ('hips', (.095, .016, .859), (.32, .045, .284))
}
BONE_R = {**F.BONE_R, 'skirt': .215, 'hand': .059, 'fore': .064, 'thigh': .095}


# 画面左の白狐を上から五頭、右の紺狐を上から四頭。
# 中心、外振り、俯き、倍率、根元から霊狐までを一緒に揺らす骨。
SPIRITS = (
    ((-.320, .418, 1.822), -57, 4, 1.11, 'crest1'),
    ((-.464, .308, 1.439), -71, 4, 1.115, 'crest1'),
    ((-.526, .155, 1.067), -8, 18, 1.138, 'cape1 cape2'),
    ((-.605, .311, .635), -54, 11, 1.11, 'hips'),
    ((-.505, .424, .394), -28, 21, 1.04, 'hips'),
    ((.401, .463, 1.767), 39, 4, 1.16, 'crest1'),
    ((.543, .309, 1.372), 76, 9, 1.177, 'crest1'),
    ((.531, .197, .978), 18, 23, 1.128, 'cape1 cape2'),
    ((.595, .363, .565), 53, 19, 1.14, 'hips'),
)


def fox_frame(i):
    origin, yaw, pitch, scale, _ = SPIRITS[i]
    a, b = np.radians([yaw, pitch])
    side = np.array([np.cos(a), np.sin(a), 0.])
    forward = np.array([np.sin(a) * np.cos(b), -np.cos(a) * np.cos(b), -np.sin(b)])
    return np.array(origin), np.stack((side, -forward, np.cross(side, -forward))), scale


def spirit(i):
    o, axes, size = fox_frame(i)
    p = Loft(f'fox{i}', 'white' if i < 5 else 'navy', 224, SPIRITS[i][-1], only=True)
    # 頬から、低く細い鼻面へ。鼻先を少し上に返す。
    p.tube([(0, .166, .01, .003, .003), (0, .099, .014, .115, .103),
            (0, .02, .009, .157, .146), (0, -.061, 0, .139, .128),
            (0, -.113, -.012, .108, .086), (0, -.159, -.04, .074, .053),
            (0, -.202, -.037, .042, .042), (0, -.219, -.026, .019, .018),
            (0, -.222, -.025, .002, .002)], guide=(0, 0, 1), steps=12, sides=76)
    for s in (-1, 1):
        p.tube([(s * .076, .004, .059, .069, .045),
                (s * .093, .012, .116, .068, .043),
                (s * .116, .021, .184, .037, .029),
                (s * .151, .018, .25, .002, .003)], sides=22)
        for z, x, y, dz in ((.016, .207, .097, .009), (-.026, .199, .129, -.068),
                             (-.065, .148, .155, -.138)):
            p.tube([(s * .072, .016, z, .072, .065), (s * .126, .067, z, .052, .044),
                    (s * x, y, dz, .001, .002)], guide=(0, 0, 1), steps=3, sides=13)
    p.grids = [(o + (v * size) @ axes, t) for v, t in p.grids]
    return p


def paint_spirit(i, P, N, noise):
    o, axes, size = fox_frame(i)
    x, y, z = ((P - o) @ axes.T / size).T
    x = abs(x)
    w = i < 5
    f = -y
    brush = noise(np.c_[x * 28 - y * 23, y * 7, z * 49 + y * 13])
    under = ss(-.3, -.68, N[:, 2] + .42 * (brush - .5))
    rear = ss(.04, .14, y + .046 * H.zig(17 * z + 4 * y))
    C = mix(COL['white'] if w else COL['navy'], rgb((203, 230, 255) if w else (25, 29, 76)),
            np.maximum(under, .74 * rear))
    C = mix(C, rgb((236, 224, 222) if w else (18, 23, 65)), .74 * rear * ss(.38, .68, brush))
    # 耳の内側に細い縁と折り返し、耳先から頬へ寒色の照り返し。
    edge = (.139 - .53 * z) - abs(x - (.047 + .437 * z))
    ear = ss(.105, .138, z + .021 * brush) * ss(.027, .008, y)
    C = mix(C, rgb((161, 200, 243) if w else (21, 25, 68)), ss(.008, .014, edge) * ear)
    C = mix(C, rgb((128, 184, 241) if w else (54, 65, 150)),
            ss(.018, .029, edge) * ear * ss(.275, .17, z))
    C = mix(C, COL['cyan'] if w else COL['azure'], .68 * ss(.008, .002, abs(edge - .01)) * ear)
    # 目は球を載せず、目尻の上がった木の葉形を顔の曲面に沿って描く。
    a = np.arctan2(x, f) - .66
    u = a / .296
    v = (z - .016 - .046 * a) / .02
    eye = abs(v) + abs(u)**1.47
    C = mix(C, rgb((36, 162, 246) if w else (22, 23, 62)), ss(1.52, 1.04, eye))
    C = mix(C, rgb((0, 128, 242)) if w else COL['gold'], ss(1.16, .82, eye))
    C = mix(C, rgb((162, 243, 255) if w else (255, 254, 228)), .45 * ss(.84, .41, eye))
    nose = np.hypot(x / .026, (z + .017) / .016)
    return mix(C, rgb((24, 25, 71) if w else (49, 69, 192)), ss(1.14, .90, nose) * ss(.18, .20, f))


# 各房は腰から後ろへ開き、最も膨らんだところから狐の襟足へ折り返す。
# 途中の断面中心と半径。二本目だけは中央を斜めにまたぐ。
ARCS = (
    [(-.079, .343, 1.164, .106), (-.122, .477, 1.415, .146), (-.273, .683, 1.606, .173),
     (-.356, .556, 1.711, .136)],
    [(.074, .476, 1.078, .109), (.174, .776, 1.152, .136), (-.016, .939, 1.379, .156),
     (-.271, .847, 1.408, .143), (-.415, .609, 1.432, .116)],
    [(-.131, .415, 1.136, .118), (-.376, .674, 1.153, .146), (-.632, .737, 1.19, .153),
     (-.698, .534, 1.238, .115), (-.631, .313, 1.134, .093)],
    [(-.098, .448, 1.1, .109), (-.337, .674, 1.003, .109), (-.611, .738, .736, .118),
     (-.614, .564, .679, .076)],
    [(.074, .513, 1.078, .117), (.012, .829, 1.002, .144), (-.212, .85, .796, .165),
     (-.381, .697, .618, .136)],
    [(.097, .379, 1.206, .102), (.227, .635, 1.452, .164), (.388, .73, 1.656, .168),
     (.478, .622, 1.72, .118)],
    [(.119, .393, 1.166, .102), (.288, .552, 1.294, .137), (.411, .691, 1.399, .142),
     (.471, .537, 1.421, .111)],
    [(.145, .471, 1.155, .109), (.363, .604, 1.105, .099), (.553, .618, 1.212, .105),
     (.602, .485, 1.178, .102), (.58, .331, 1.069, .088)],
    [(.078, .504, 1.083, .114), (.166, .82, 1.097, .125), (.344, .852, .843, .133),
     (.411, .713, .693, .114)]
)


@lru_cache(None)
def tail_frame(i):
    o, axes, _ = fox_frame(i)
    rows = np.array([(.049 * np.sign(o[0]), .128, .941, .062), *ARCS[i],
                     (*(o + .033 * axes[1]), .09)])
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(rows[:, :3], axis=0), axis=1))]
    t /= t[-1]
    path = CubicSpline(t, rows[:, :3], bc_type='natural')
    u = np.linspace(0., 1., 321)
    c, d = path(u), unit(path(u, 1))
    r = PchipInterpolator(t, rows[:, 3])(u)
    # 折り返しでも断面と毛流れを反転させないよう、一つ前の断面から軸を運ぶ。
    side = np.empty_like(c)
    side[0] = unit(np.cross([0, 0, 1], d[0]))
    for j in range(1, len(u)):
        side[j] = unit(side[j-1] - d[j] * (side[j-1] @ d[j]))
    return c, r, side, np.cross(d, side), cKDTree(c)


def tail(i):
    c, r, side, up, _ = tail_frame(i)
    p = Loft(f'tail{i}', 'frost', 244, SPIRITS[i][-1], only=True)
    ix = np.arange(0, len(c), 2)
    t = ix[:, None] / (len(c) - 1)
    a = np.linspace(0., 2 * np.pi, 98, endpoint=False)[None, :]
    turn = .72 * t + .24 * np.sin(np.pi * t) + i * .68
    field = np.cos(4 * (a - turn)) + .56 * np.cos(7 * (a - turn) + .3)
    re = r[ix, None] * (1. + .115 * field * ss(.0, .43, t))
    radial = np.cos(a)[..., None] * side[ix, None] + np.sin(a)[..., None] * up[ix, None]
    p.grid(c[ix, None] + radial * re[..., None], seal=True)
    # 最も膨らむところから、芯の流れを引き継いで輪郭の外へはねる房を作る。
    peak = int(c[:, 1].argmax())
    # 輪郭の左右に四束、背側の稜線に長短二束。端の房は揃えずに返す。
    for j, lag in enumerate((-49, -32, -13, 1, -21, 11)):
        n = peak + lag
        slope = unit(c[n] - c[n-44])
        edge = unit(np.cross([0., 1., 0.], slope)) * (-1 if j % 2 else 1)
        reach = (.91, 1.11, .9, .98, 1.32, .96)[j] + .18*np.sin(i*3 + j)
        if j >= 4:
            edge = .39 * edge + np.array([0., .56, 0.])
        lock = []
        for step, w, h, radius in ((-39, .36, .29, .56), (-11, .73, .42, .47),
                                    (6, .94, .39, .32), (30, 1.28, .31, .017)):
            pos = c[n + min(step, 0)] + (w * edge + [0, h, 0]) * r[n]
            if j >= 4:
                radius *= .76
            pos += slope * max(step, 0) * reach * r[n] / 23.
            lock.append((*pos, r[n] * radius, r[n] * radius * .71))
        p.tube(lock, guide=(0, 1, 0), steps=3, sides=14)
    return p


def fur_coords(i, P):
    c, _, side, up, tree = tail_frame(i)
    n = tree.query(P)[1]
    q = P - c[n]
    t = n / (len(c) - 1)
    a = np.arctan2((q * up[n]).sum(1), (q * side[n]).sum(1)) - .72*t - .24*np.sin(np.pi*t) - i*.68
    return a, t


def paint_tail(i, P, N, noise):
    a, t = fur_coords(i, P)
    # 刷毛の先がたどる曲線を作る。幅の違う筋を同じ方向に沿わせる。
    a += .23 * np.sin(6*t + .74*i + 2*a) + .093 * np.cos(4*a - 4*t)
    a += .059 * np.sin(16*t + 3*a + 1.9*i)
    u = np.c_[np.cos(a), np.sin(a), t]
    wide = noise(u * [3.2, 3.2, 4] + .71*i)
    hair = noise(u * [7.65, 7.65, 5.1] + .93*i)
    fine = noise(u * [13.5, 13.5, 6] - 6)
    # 上面と根元に白い反射を残し、折り返しの内側に濃い水色を重ねる。
    light = (.022 + .133 * N[:, 2] + .40 * ss(.61, .30, t) + .082 * np.cos(5*a - 4*t)
             + .111 * np.sin(10*a - 3*t + 1.7*np.sin(4*a + .7*i))
             + .78 * (wide - .5) + .96 * (hair - .5) + .68 * (fine - .5))
    light += (.205 if i in (4, 6, 3) else -.054 if i in (1, 8, 2) else .04)
    C = mix(rgb((2, 94, 132)), rgb((0, 194, 212)), ss(-.44, .01, light))
    C = mix(C, rgb((0, 255, 255)), ss(-.07, .226, light))
    C = mix(C, rgb((105, 255, 255)), ss(.252, .46, light))
    return mix(C, COL['white'], ss(.426, .638, light))


def head():
    # 左右の瞳を一枚の曲面に描く。鼻筋から顎まで頂点を共有する。
    h = Loft('head', 'skin', 402, 'head', only=True)

    def face(g, t, a):
        x, y, z = g.transpose(2, 0, 1)
        y -= .012 * np.exp(-((z - 1.462) / .018)**2 - (x / .012)**2) * (y < 0)
        y -= .023 * ss(.0, .125, abs(x)) * ss(.0, -.081, y) * ss(1.39, 1.464, z)
        return g

    h.tube([(0, .0, 1.712, .091, .099), (0, .002, 1.654, .148, .155),
            (0, .003, 1.564, .168, .178), (0, .001, 1.512, .172, .177),
            (0, -.013, 1.461, .158, .158), (0, -.029, 1.431, .135, .135),
            (0, -.052, 1.402, .084, .101), (0, -.084, 1.383, .043, .058),
            (0, -.106, 1.376, .012, .012)],
           steps=17, sides=298, upright=True, shape=face)
    return h


def paint_face(P, N):
    X, y, z = P.T
    x = abs(X)
    f = ss(-.052, -.103, y)
    # 額の青みと頬のほのかな紅。右目は蒼、左目は藤紫。
    C = mix(COL['skin'], rgb((220, 218, 251)), .65 * ss(1.524, 1.615, z) + .35 * ss(-.4, -.9, N[:, 2]))
    cheek = np.hypot((x - .105) / .043, (z - 1.449) / .02)
    C = mix(C, rgb((253, 170, 196)), .54 * ss(1.34, .38, cheek) * f)
    out = abs(x - .127 - .35 * (z - 1.522)) + .53 * abs(z - 1.522)
    C = mix(C, rgb((188, 40, 72)), .95 * ss(.031, .014, out) * f)
    # 目の下で外側につり上がる、二色の隈取り。
    q = (x - .109) / .033
    line = z - 1.457 - .035 * q - .024 * q**2
    wedge = ss(.019, .013, abs(q) * .016 + abs(line)) * f
    C = mix(C, rgb((25, 29, 103)), wedge)
    C = mix(C, rgb((48, 63, 181)), wedge * ss(.011, -.008, line))
    a = ((X > 0) * 1.)[:, None]
    iris = (1 - a) * rgb((65, 160, 252)) + a * rgb((231, 115, 236))
    dark = (1 - a) * rgb((25, 44, 139)) + a * rgb((113, 36, 151))
    u = (x - .08) / .052
    v = z - 1.499 - .006 * u
    top = .023 - .012 * u**2
    bot = -.031 + .025 * u**2
    ins = ss(.001, -.001, v - top) * ss(-.002, .001, v - bot) * ss(1.09, .94, abs(u)) * f
    C = mix(C, rgb((255, 255, 255)), ins)
    C = mix(C, rgb((164, 163, 219)), ins * ss(.019, .003, top - v))
    U, V = (x - .069) / .028, (z - 1.497) / .032
    radius = np.hypot(U, V)
    pupil = np.hypot(U / .29, V / .49)
    color = mix(dark, iris, ss(.36, -.68, V))
    color = mix(color, dark * .53, .77 * ss(.8, .96, radius) + .9 * ss(1.1, .8, pupil))
    color = mix(color, np.minimum(iris + .32, 1), .86 * ss(.25, .08, abs(radius - .68)) * ss(-.21, -.58, V))
    for dx, dz, w in ((-.39, .28, .22), (.47, -.4, .111)):
        color = mix(color, COL['white'], ss(w + .05, w - .05, np.hypot(np.sign(X)*U - dx, V - dz)))
    C = mix(C, color, ss(1.04, .92, radius) * ss(.002, -.002, v - top) * f)
    # 上まぶたは内側を細く、目尻に向かって太くしてから一筆で払う。
    thick = .0045 + .0058 * ss(-.97, .88, u)
    lash = ss(.001, -.001, abs(v - top - .003) - thick) * ss(1.06, .97, abs(u))
    wing = ss(.6, .84, u) * ss(.002, -.001, abs(v - .019 - .008*(u - 1)) - .023*(1.35 - u))
    C = mix(C, rgb((19, 17, 54)), np.maximum(lash, wing) * f)
    brow = ss(.0032, .001, abs(z - 1.549 - .016*u + .008*u**2)) * ss(.74, .65, abs(u))
    C = mix(C, rgb((173, 86, 137)), .72 * brow * f)
    C = mix(C, rgb((225, 126, 158)), ss(1.28, .54, np.hypot((X - .002) / .004, (z - 1.463) / .008)) * f)
    lip = ss(.0041, .0018, abs(z - 1.415 + .16 * X + 6 * X**2)) * ss(.013, .009, x)
    return mix(C, rgb((186, 69, 109)), lip * f)


def hair():
    h = Loft('hair', 'navy', 384, 'head hair1 hair2', only=True)
    # 頭頂から後ろ髪までを一続きにし、左右の毛先は別の高さで外に返す。
    a = np.linspace(-np.pi, np.pi, 158, endpoint=False)[None, :]
    t = np.linspace(.018, 1, 67)[:, None]
    back = ss(.56, 1.06, abs(a))
    angle = np.minimum(1.562, t * (1.22 + back * 2.16))
    u = ss(1.5, 3.38, t * (1.22 + back * 2.16))
    length = .342 + .121 * ss(-.45, .56, np.sin(a)) + .064 * H.zig(a * 2.9)
    r = .199 * np.sin(angle) + .014 * u + .005 * np.sin(a * 21 - u * 2) * u
    x = (r + (.083 + .077 * ss(.2, 1.1, a)) * u**2) * np.sin(a)
    y = .016 - r * np.cos(a) + .14 * u**2
    z = 1.571 + .209 * np.cos(angle) - u * length
    h.grid(np.stack((x, y, z), axis=-1), flip=True, pole=(0, .016, 1.78))

    # 分け目を少し紺側に寄せ、白髪の幅広の房を斜めにかぶせる。
    b = Loft('bangs', 'navy', 158, 'head', only=True)
    light = Loft('fringe', 'white', 238, 'head', only=True)
    for j, rows in enumerate((
        [(-.031, -.018, 1.77, .031), (-.093, -.115, 1.713, .055),
         (-.127, -.147, 1.617, .052), (-.135, -.145, 1.541, .028), (-.155, -.132, 1.487, .001)],
        [(-.046, -.037, 1.762, .024), (-.081, -.14, 1.708, .046),
         (-.088, -.184, 1.618, .035), (-.068, -.195, 1.569, .018), (-.029, -.19, 1.546, .001)],
        [(-.035, -.054, 1.77, .019), (-.046, -.141, 1.717, .042),
         (-.038, -.204, 1.632, .023), (-.013, -.209, 1.568, .016), (-.002, -.198, 1.534, .001)],
        [(-.029, -.023, 1.774, .04), (-.004, -.128, 1.742, .067),
         (.017, -.194, 1.666, .069), (.061, -.201, 1.596, .044), (.112, -.186, 1.541, .002)],
        [(-.009, -.023, 1.769, .04), (.071, -.083, 1.74, .069),
         (.112, -.143, 1.652, .061), (.145, -.164, 1.553, .024), (.202, -.131, 1.495, .001)],
    )):
        lock = b if j < 2 else light
        lock.tube([(*q, min(.021, q[-1] * .8)) for q in rows], guide=(0, -1, .65), steps=6, sides=27)
    l = Loft('locks', 'navy', 358, 'head hair1 hair2', only=True)
    for sign in (-1, 1):
        w = sign == 1
        for j in range(3):
            ex = (.23, .354, .473)[j] if w else (.259, .277, .318)[j]
            ez = (1.159, 1.197, 1.241)[j] if w else (1.216, 1.259, 1.208)[j]
            y = -.112 + .066*j
            l.tube([(sign * (.113 + .019*j), y + .055, 1.699, .035, .032),
                    (sign * (.162 + .018*j), y, 1.578, .036, .038),
                    (sign * (.167 + .026*j), y, 1.428, .035, .048),
                    (sign * (.195 + .037*j), y - .015, 1.347, .057, .052),
                    (sign * (.26 + .042*j if w else .231 + .032*j), y - .024, ez + .044, .042, .034),
                    (sign * ex, y - .039, ez, .001, .002)], guide=(sign * .46, -1, .27), sides=22)
    return h, b, light, l


def paint_hair(part, P, N, noise):
    x, y, z = P.T
    parting = -.036 - .027 * ss(1.75, 1.65, z) + .032 * ss(1.65, 1.548, z)
    w = ss(parting - .004, parting + .003, x)
    a = np.arctan2(x + .032, .016 - y)
    u = a - .38 * ss(1.77, 1.515, z) * ss(1.3, .39, abs(a)) - .38 * ss(1.44, 1.15, z) * np.sign(x)
    q = np.c_[np.sin(u), np.cos(u), z]
    strand = noise(q * [13, 13, 4])
    fine = noise(q * [38, 38, 5])
    light = N[:, 2] + .55 * (strand - .5) + .36 * (fine - .5)
    dark = mix(rgb((21, 23, 78)), rgb((31, 40, 113)), ss(-.46, .44, light))
    dark = mix(dark, COL['blue'], .53 * ss(.42, .83, strand) * ss(1.32, 1.45, z))
    gleam = ss(.028, .002, abs(z - 1.673 - .018 * np.sin(4*a) - .025 * (fine - .5)))
    dark = mix(dark, rgb((89, 115, 244)), .6 * gleam * ss(.43, .65, strand))
    white = mix(rgb((135, 144, 213)), COL['white'], ss(-.674, .34, light))
    white = mix(white, COL['lilac'], .54 * ss(.67, .78, fine))
    C = mix(dark, white, w)
    if part == 'hair':
        # 耳の間の後ろ毛は濃紺から、尾の根元へ向かって白に変わる。
        line = z - 1.617 + .059 * H.zig(23*x) + .048 * (strand - .5)
        nape = mix(white, COL['ink'], ss(-.039, .018, line))
        return mix(C, nape, ss(.122, .182, y) * ss(1.37, 1.52, z))
    if part == 'bangs':
        return dark
    if part == 'fringe':
        # 前髪の折れ目を淡い藤色で縁取る。
        edge = ss(.45, .82, abs(N[:, 0])) * ss(1.76, 1.61, z)
        shade = np.maximum(.84 * ss(-.092, -.62, N[:, 2]), .54 * edge)
        return mix(white, rgb((117, 126, 224)), shade)
    return C


def adornments():
    ear = Loft('ears', 'ink', 192, 'ear1 ear2')

    def fold(g, t, a):
        g[..., 1] += .027 * ss(.43, 1., np.sin(a)) * np.sin(t * np.pi)
        return g

    ear.tube([(.119, .033, 2.035, .003, .002), (.119, .029, 2.01, .017, .016),
              (.126, .023, 1.889, .044, .036), (.134, .011, 1.762, .052, .049),
              (.13, .012, 1.694, .04, .039)], upright=True, sides=33, steps=7, shape=fold)
    flame = Loft('crown', 'blue', 104, 'head', only=True)
    for i in (-1, 0, 1):
        flame.tube([(.036*i, .065, 1.717, .042), (.053*i, .069, 1.805, .042),
                    (.068*i, .064, 1.877, .027), (.089*i - .047*(i == 0), .082, 1.956 - .045*abs(i), .002)],
                   guide=(0, -1, 0), sides=16)
    ruff = Loft('ruff', 'ink', 296, 'chest')
    # 深紺の外側と群青の内側で二段の房を作る。
    for j, deg in enumerate((-24, -7, 8, 22, 39, 56, 73)):
        a = np.radians(deg)
        for inner in range(2 if j in (1, 2, 3, 4) else 1):
            u = np.array([np.cos(a + .13 * inner), .17, np.sin(a + .13 * inner)])
            c = np.array([.035, .117 - .098 * inner, 1.465])
            length = (.355 + .064 * (j % 2)) - .135 * inner
            ruff.tube([(*(c + u * .089), .058, .051), (*(c + u * length * .65), .072 - inner*.025, .058),
                       (*(c + u * length - [0, 0, .023]), .002, .001)], sides=18, steps=4)
    return ear, flame, ruff


def clothes():
    # 首・胴・腰は途切れない不透明な衣。腰の上で白い毛縁を山形に折り返す。
    d = Loft('dress', 'navy', 358, 'hips spine chest neck clav')

    def peplum(g, t, a):
        x, y, z = g.transpose(2, 0, 1)
        z += ss(.996, .9, z) * (.042 * np.sin(6*a + 1.11) - .026 * H.zig(5*a))
        return g

    d.tube([(0, 0, 1.434, .049, .05), (0, 0, 1.351, .049, .052),
            (0, .006, 1.309, .082, .079), (0, .012, 1.278, .171, .102),
            (0, .012, 1.213, .164, .122), (0, .013, 1.111, .141, .125),
            (0, .01, 1.025, .149, .124), (0, .009, .961, .187, .151),
            (0, .009, .896, .212, .171), (0, .016, .858, .249, .187),
            (0, .016, .859, .217, .166)], upright=True, half=True, sides=62, steps=7, shape=peplum)

    # 厚みのある前開きの外衣。裾をふくらませてから内向きに返し、後ろの丈は短く。
    hem = Loft('hem', 'ink', 620, 'hips spine skirt')
    a = np.linspace(0., np.pi, 102)[None, :]
    t = np.linspace(0., 1., 52)[:, None]
    angle = a + (1 - a / np.pi) * .609 * ss(.121, .921, t)
    fringe = .079 * (H.zig(2.09 * a + .16) - .5) + .018 * np.cos(7*a)
    lift = .325 * ss(1.96, 2.61, a)
    length = .844 - lift - .054 * ss(.74, .0, a) + fringe * ss(2.97, 2.15, a)
    z = .928 - length * t
    wave = np.sin(a*10 - 2*t) * .71 + .35 * np.sin(17*a + 4*t)
    r = PchipInterpolator([0, .12, .36, .58, .78, .87, 1], [.164, .222, .315, .402, .497, .502, .385])(t)
    rx = r + .019 * wave * t + .016 * np.sin(8*a) * t**4
    ry = .15 + .127 * t + .019 * wave * t
    x = rx * np.sin(angle)
    y = .012 + .021 * t - ry * np.cos(angle)
    outside = np.stack((x, y, z), -1)
    inside = np.stack((x - .051*np.sin(angle), y + .046*np.cos(angle), z + .012), -1)
    # 表地と裏地は裾で折り返し、前端の厚みを同じ頂点で閉じる。
    hem.grid(np.concatenate((outside, inside[::-1])), half=True, flip=True)
    v, f = hem.grids[0]
    ends = np.arange(0, len(v), outside.shape[1])
    outer, inner = np.split(ends, 2)
    inner = inner[::-1]
    edge = np.vstack((np.c_[outer[1:], outer[:-1], inner[:-1]],
                      np.c_[outer[1:], inner[:-1], inner[1:]]))
    # 腰の断面も閉じ、軽量化しても背縫いの端点を残す。
    top = np.arange(outside.shape[1])
    facing = top + inner[0]
    waist = np.vstack((np.c_[top[:-1], top[1:], facing[1:]],
                       np.c_[top[:-1], facing[1:], facing[:-1]]))
    hem.grids[0] = (v, np.vstack((f, edge, waist)))
    return d, hem


def limbs():
    leg = Loft('legs', 'blue', 398, 'hips thigh shin foot')
    leg.tube([(.069, .016, .918, .068, .079), (.078, .015, .82, .084, .102),
              (.084, .003, .637, .086, .096), (.083, -.031, .472, .081, .088),
              (.078, -.019, .389, .083, .09), (.077, -.015, .344, .081, .082),
              (.076, 0, .296, .078, .079), (.066, .016, .17, .066, .065),
              (.066, .011, .121, .057, .059), (.066, -.009, .084, .058, .082),
              (.065, -.033, .056, .061, .106), (.065, -.052, .028, .054, .107),
              (.064, -.063, .011, .043, .079), (.063, -.066, .003, .014, .021)],
             upright=True, sides=32, steps=5)
    sleeve = Loft('sleeve', 'navy', 374, 'clav arm fore hand')
    sleeve.tube([(.117, .015, 1.272, .044), (.161, .001, 1.259, .057),
                 (.181, -.014, 1.19, .061), (.208, -.052, 1.108, .066),
                 (.186, -.094, 1.084, .064), (.112, -.142, 1.022, .055),
                 (.075, -.157, 1.007, .042), (.034, -.171, .977, .047),
                 (.001, -.174, .953, .039), (-.029, -.166, .939, .009)],
                guide=(1, -.48, .3), sides=27, steps=5)
    # 白手袋の親指と指先。
    sleeve.tube([(.057, -.174, .996, .023), (.028, -.209, .991, .017),
                 (-.004, -.209, .979, .008)], guide=(0, 0, 1), sides=16)
    cuff = Loft('cuff', 'frost', 196, 'fore hand')
    cuff.tube([(.011, -.196, .948, .037, .03), (.075, -.219, 1.005, .047, .027),
               (.154, -.189, 1.043, .033, .024), (.195, -.173, 1.081, .028, .015),
               (.272, -.14, 1.106, .012, .009), (.356, -.079, 1.18, .004, .004)], sides=18, steps=5)
    cuff.tube([(.059, -.21, .998, .025), (.104, -.222, 1.043, .021),
               (.165, -.169, 1.121, .002)], sides=16)
    return *leg.pair(), *sleeve.pair(), *cuff.pair()


def paint_outfit(part, P, N, noise):
    x, y, z = P.T
    a = np.arctan2(x, .014 - y)
    if part == 'dress':
        brush = noise(np.c_[a*17, z*5, x*9])
        C = mix(COL['ink'], COL['navy'], .26 + .85 * brush)
        C = mix(C, COL['blue'], .72 * ss(.6, .82, brush))
        # 双襟と中央の菱形の留め、交差する紺の縁取り。
        f = ss(.018, -.058, y)
        fold = abs(x - .061 - .47*(z - 1.2))
        C = mix(C, COL['blue'], ss(.079, .047, fold)*f*ss(1.122, 1.195, z))
        C = mix(C, COL['ink'], ss(.044, .033, fold)*f*ss(1.144, 1.215, z))
        v = z - 1.201 - 1.48 * x
        C = mix(C, COL['blue'], ss(.081, .008, abs(v)) * f)
        C = mix(C, COL['white'], ss(-.004, .004, v - .009*H.zig(37*x)) * f)
        gem = x + .6*abs(z - 1.294)
        C = mix(C, COL['navy'], ss(.025, .019, gem) * f)
        C = mix(C, COL['azure'], ss(.014, .008, gem) * f)
        C = mix(C, rgb((212, 151, 192)), ss(1.314, 1.333, z))
        k = z - 1.14 + .67*x
        C = mix(C, rgb((14, 18, 55)), ss(.039, .03, abs(k)) * f)
        C = mix(C, COL['blue'], ss(-.006, .006, -k - .027) * f * ss(.96, 1.02, z))   # 胸から腰まで切れ目のない衣(お腹は出さない)
        C = mix(C, COL['azure'], .72 * ss(.051, .044, x + .7 * abs(z - 1.066)) * f)
        rim = z - (.897 + .042 * np.sin(6*a - 1.11) - .026 * H.zig(5*a + .5))
        C = mix(C, COL['ink'], ss(.972, .954, z))
        C = mix(C, COL['navy'], .71 * ss(.57, .74, brush) * ss(1.01, .952, z))
        return mix(C, COL['white'], ss(.01, .001, rim - .016 * H.zig(6*a)) * ss(.991, .956, z))
    if part == 'hem':
        # 大きな鋸歯の内側に、流れの異なる細い毛と折り目を入れる。
        u = a - .76 * ss(.94, .09, z) * ss(2.9, .24, a)
        tuft = H.zig(2.26*u + .34*z + .16)
        brush = noise(np.c_[u*17, 6*z, x*5])
        h = z + .101 * tuft + .04 * H.zig(u*5 - .63*z) + .062 * (brush - .5)
        C = mix(rgb((19, 23, 51)), rgb((24, 27, 65)), ss(.36, .72, brush))
        C = mix(C, COL['navy'], ss(.53, .557, h - .121 * np.sin(3*u + .43)))
        C = mix(C, COL['blue'], ss(.793, .802, h + .064 * np.sin(4*u)))
        C = mix(C, COL['ink'], ss(.892, .906, h + .012 * H.zig(6*u)))
        flash = abs(z - .197 - .058 * np.sin(4*u + .1) + .137*(tuft - .5))
        C = mix(C, rgb((21, 38, 154)), ss(.051, .034, flash) * ss(.41, .65, 1. - abs(u - .648)))
        C = mix(C, rgb((14, 21, 64)), .74 * ss(.24, .045, abs(np.sin(6*u - .31))))
        # 後ろ裾の青い縁と、その上の小さな紺の毛束。
        edge = .151 + .282*ss(2.18, 2.72, a) + .065*H.zig(4.1*a + .6*z) + .049*(brush-.5)
        C = mix(C, COL['blue'], ss(.012, .001, abs(z-edge)-.034) * ss(1.36, 2.38, a))
        inside = ss(.015, -.075, N[:, 0]*x + N[:, 1]*(y - .021))
        return mix(C, rgb((20, 24, 54)), inside)
    if part == 'legs':
        a = np.arctan2(x - .08, .01 - y)
        C = mix(COL['navy'], rgb((26, 29, 88)), ss(-.1, -.89, N[:, 1]))
        t = z - .043 * H.zig(a * 2 + .34)
        C = mix(C, COL['blue'], ss(.473, .455, t + .071 * np.cos(a * 2)))
        boot = mix(rgb((211, 213, 248)), COL['white'], ss(.002, .081, z))
        boot = mix(boot, rgb((120, 137, 221)), ss(.09, .63, N[:, 1]) * ss(.455, .18, z))
        boot = mix(boot, rgb((170, 175, 239)), .76 * ss(.003, .055, abs(x - .068)) * ss(.002, -.057, y) * ss(.41, .28, z))
        boot = mix(boot, rgb((90, 98, 188)), ss(.02, .008, abs(z - .129)) * ss(.0, .064, y))
        return mix(C, boot, ss(.329, .323, t))
    if part == 'sleeve':
        C = mix(COL['ink'], COL['blue'], .67 * ss(.28, .76, noise(P*[23, 14, 6])))
        edge = z - 1.176 + .51*(x - .17) - .034*H.zig(x*12 + 4*y)
        C = mix(C, COL['white'], ss(.031, .014, abs(edge)))
        C = mix(C, COL['lilac'], ss(1.023, .986, z))
        C = mix(C, COL['white'], ss(.087, .067, x))
        fingers = abs(np.sin(190 * (z + .31*x)))
        return mix(C, COL['lilac'], .6 * ss(.52, .12, fingers) * ss(.044, .021, x))
    if part == 'cuff':
        u = z - 1.053 - .627 * (x - .17)
        C = mix(COL['white'], rgb((7, 150, 236)), ss(.042, .017, abs(u)) * ss(.014, .072, x))
        C = mix(C, COL['blue'], ss(.025, .014, abs(u) + .46 * abs(x - .175)))
        C = mix(C, COL['white'], .87 * ss(.007, .001, abs(u - .026)))
        return mix(C, COL['azure'], ss(.012, .005, abs(u - .018)) * ss(.059, .023, x))


LAMP = np.array([.889, -.056, 1.298])


def lantern():
    lamp = Loft('lamp', 'lamp', 346, 'crest1', only='R')
    rings = [(.219, .012), (.215, .094), (.167, .068), (.154, .079),
             (.117, .122), (.054, .149), (-.006, .155), (-.069, .145),
             (-.131, .111), (-.159, .067), (-.171, .071), (-.194, .049),
             (-.211, .032), (-.24, .002)]

    def ribs(g, t, a):
        w = .046 * ss(.86, 1., np.cos(a * 6)) * ss(.171, .143, abs(g[..., 2] - LAMP[2]))
        g[..., :2] += (g[..., :2] - LAMP[:2]) * w[..., None]
        return g

    lamp.tube([(*(LAMP + [0, 0, z]), r) for z, r in rings], sides=90, steps=5, upright=True, shape=ribs)
    fire = Loft('fire', 'cyan', 188, 'crest1', only='R')
    for s in (1, -1):
        for z in (.05, -.041):
            fire.tube([(*(LAMP + [s*.103, -.084, z-.019]), .018),
                       (*(LAMP + [s*.149, -.091, z+.008]), .024),
                       (*(LAMP + [s*.221, -.092, z+.099]), .002)], sides=16)
    for s in (-1, 1):
        fire.tube([(*(LAMP + [.018*s, 0, .194]), .034), (*(LAMP + [.025*s, 0, .233]), .046),
                   (*(LAMP + [.012*s, .006, .288]), .036), (*(LAMP + [-.041+.011*s, 0, .333]), .022),
                   (*(LAMP + [-.037-.054*s, .006, .394 - .019*s]), .001)], sides=19)
    return lamp, fire


def paint_lamp(part, P, N, noise):
    x, y, z = (P - LAMP).T
    a, u = np.arctan2(x, -y), abs(x)
    grain = noise(np.c_[x*57, y*64, z*19])
    if part == 'fire':
        q = np.where(z > .171, z - .202, u - .103)
        C = mix(COL['white'], rgb((0, 116, 245)), ss(-.032, .069, q + .056*(grain - .5)))
        return mix(C, COL['blue'], ss(.036, .113, q + .09*(grain - .5)))
    f = ss(-.012, -.081, y)
    C = mix(COL['lamp'], rgb((21, 28, 78)), ss(.111, .152, abs(z)) + ss(.12, .04, -y))
    C = mix(C, rgb((55, 137, 249)), .71 * ss(.097, .01, abs(z)) * f)
    C = mix(C, rgb((67, 87, 158)), .3 * ss(.82, .99, np.cos(z*144)))
    metal = mix(rgb((122, 137, 186)), rgb((230, 233, 255)), ss(-.56, .51, np.sin(a*6 + 1.)))
    metal = mix(metal, COL['ink'], .72 * ss(.78, .99, np.cos(297 * (z - .001))))
    C = mix(C, rgb((181, 204, 245)), ss(.881, .959, -np.cos(a*6)) * ss(.025, .046, abs(x)))
    C = mix(C, metal, ss(.154, .16, abs(z)))
    # 正面だけに光る目と牙。後ろには銀の縁と青い張り地が残る。
    eye = abs(z - .044 - .28 * (u - .069)) + .47 * abs(u - .077)
    teeth = abs(z + .043 - .042 * (H.zig(24*x) - .5)) + .46*np.maximum(u - .082, 0)
    light = np.minimum(eye, teeth) + .013*(grain - .5)
    C = mix(C, COL['cyan'], .72 * ss(.046, .01, light) * f)
    return mix(C, COL['white'], ss(.03, .014, light) * f)


def parts():
    return [head(), *hair(), *adornments(), *clothes(), *limbs(),
            *(tail(i) for i in range(9)), *(spirit(i) for i in range(9)), *lantern()]


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part.startswith('fox'):
        return paint_spirit(int(part[-1]), P, N, noise)
    if part.startswith('tail'):
        return paint_tail(int(part[-1]), P, N, noise)
    if part == 'head':
        return paint_face(P, N)
    if part in ('hair', 'locks', 'bangs', 'fringe'):
        return paint_hair(part, P, N, noise)
    if part == 'ears':
        v = z + .034*(noise(P*[86, 54, 11]) - .5)
        w = np.interp(z, [1.734, 1.771, 1.867, 1.994], [.0, .037, .028, 0.])
        edge = w - abs(x - .127 + .059*(z - 1.89))
        C = mix(C, COL['navy'], ss(-.002, .005, edge) * ss(.034, -.014, y) * ss(1.958, 1.83, v))
        C = mix(C, COL['azure'], ss(.025, .046, y) * ss(1.728, 1.846, v))
        return mix(C, COL['frost'], ss(.024, .043, y) * ss(1.825, 2.026, v))
    if part == 'crown':
        C = mix(C, COL['azure'], ss(1.73, 1.877, z))
        return mix(C, COL['cyan'], ss(1.829, 1.965, z - .62*abs(x)))
    if part == 'ruff':
        C = mix(C, COL['navy'], .62 * ss(.49, .78, noise(P*[14, 29, 26])))
        return mix(C, COL['azure'], ss(.129, .036, y))
    if part in ('dress', 'hem', 'legs', 'sleeve', 'cuff'):
        return paint_outfit(part, P, N, noise)
    if part in ('lamp', 'fire'):
        return paint_lamp(part, P, N, noise)
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        height = np.zeros(len(q))
        rough = .86
        if part.startswith('tail'):
            a, t = fur_coords(int(part[-1]), q)
            height = .001 * noise(np.c_[11 * np.sin(a), 11 * np.cos(a), t * 6])
        elif part in ('hair', 'bangs', 'fringe', 'locks'):
            height = .0013 * noise(q * [74, 65, 7])
            rough = .69
        elif part == 'lamp':
            height = .00057 * np.cos(144 * (q[:, 2] - LAMP[2]))
            rough = .49
        return height, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return f
