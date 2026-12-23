"""氷獄竜グラキエス。三稜の氷の冠、薄氷の翼、青から菫色へ連なる腹板。"""
import numpy as np

import fire as dragon
from fire import MOTION, BONE_XF
from sculpt import Part, rot, smoothstep as ss


NAME = 'glacies_ssr'
CRISP = True
EXTRA = {'glow': 1.18, 'dim': .42, 'bound': 2.08}
SHADE = (.75, .84, .98)

PALETTE = {
    'skin': (120, 162, 220), 'violet': (71, 50, 198), 'back': (162, 212, 255), 'horn': (143, 187, 251),
    'claw': (50, 236, 255), 'chin': (45, 198, 255), 'tongue': (128, 193, 255),
    'wing_in': (58, 148, 249), 'wing_out': (244, 253, 255), 'fin': (12, 185, 255),
}
TEXEL = {**dragon.TEXEL, 'head': 2.55, 'wingbone': .89, 'tail': .92,
         'fin1': 1.20, 'fin2': 1.20}

# 腰の後ろへ弧を描いてから、左へ流れる刃状の尾。太い部分は腰と一緒に動く。
TAIL = [
    (0, .110, .793, .177), (0, .315, .714, .157), (.010, .523, .573, .145),
    (.045, .682, .502, .140), (.131, .837, .451, .136), (.294, .974, .458, .139),
    (.487, 1.090, .491, .151), (.678, 1.185, .399, .106), (.896, 1.275, .192, .003),
]
BONES = dict(dragon.BONES)
BONE_R = {**dragon.BONE_R, 'wingA': .157, 'wingB': .138}
for i, name in enumerate(dragon.TAIL, 2):
    BONES[name] = (BONES[name][0], TAIL[i][:3], TAIL[i + 1][:3])


# 前腕から下は内寄りに下ろす。鉤爪の根元には指先と同じ座標、同じ骨を使う。
BONES.update({
    'armL': ('clavL', (.276, -.033, 1.391), (.387, .080, 1.143)),
    'foreL': ('armL', (.387, .080, 1.143), (.393, .003, .966)),
    'handL': ('foreL', (.393, .003, .966), (.393, -.044, .871)),
})
DIGITS = [
    (.314, -.031, .888, -.004, .96), (.388, -.091, .863, -.012, 1.06),
    (.455, -.069, .863, -.011, .95), (.499, -.005, .891, .002, .72),
]


def arms():
    a = Part('arms', voxel=.005, tris=894)
    claws = Part('claws_hand', voxel=.0032, tris=428)
    a.bones = claws.bones = ['chest'] + dragon.ARM
    a.ball((.238, -.008, 1.377), (.144, .117, .084), rot(0, 25, -5), k=.025, mirror=True)
    a.cone((.273, .009, 1.340), (.388, .076, 1.141), .084, .070, k=.025, mirror=True)
    a.ball((.334, -.026, 1.255), (.077, .087, .149), rot(19, -31, 0), k=.027, mirror=True)
    a.ball((.332, .077, 1.261), (.077, .065, .132), rot(12, -30, 0), k=.022, mirror=True)
    a.cone((.388, .074, 1.148), (.398, .006, .951), .068, .074, k=.022, mirror=True)
    a.ball((.405, .040, 1.044), (.096, .106, .128), rot(-22, -2, 0), k=.015, mirror=True)
    a.add(dragon.Ridge([
        (.331, -.010, 1.076), (.389, -.024, 1.157), (.458, .013, 1.124),
        (.492, .030, 1.050), (.438, -.068, .986), (.395, -.081, 1.040),
        (.348, -.057, .999), (.403, .099, 1.044),
    ], .008), k=.017, mirror=True)
    a.ball((.398, -.012, .934), (.100, .079, .077), rot(-24, 0, 0), k=.020, mirror=True)
    for x, y, z, dx, scale in DIGITS:
        a.cone((.399 + .68 * (x - .399), -.002, .938), (x, y, z),
               .044, .035 * scale, k=.013, mirror=True)
        claws.chain([(x, y, z + .016, .024 * scale),
                     (x, y - .023, z - .012, .035 * scale),
                     (x + dx * .44, y - .028, z - .057 * scale, .028 * scale),
                     (x + dx, y + .002, z - .107 * scale, .004)],
                    n=3, k=.002, mat='claw', mirror=True)
    return a, claws


# 肩から手首へ弧を描き、翼指は後ろへ払う。第三指だけが膝の高さまで下りる。
WRIST = (.794, .580, 1.761)
ROOT = [(.785, .578, 1.749), (.619, .508, 1.654), (.418, .388, 1.577),
        (.272, .302, 1.482), (.187, .206, 1.408), (.126, .129, 1.364)]
FINGERS = [
    [(.814, .569, 1.751), (.986, .607, 1.315), (1.315, .598, .933), (1.644, .606, .608)],
    [(.807, .571, 1.751), (.941, .629, 1.250), (1.234, .646, .905), (1.504, .666, .502)],
    [(.799, .573, 1.750), (.918, .637, 1.218), (1.181, .667, .756), (1.334, .579, .190)],
    [(.792, .575, 1.749), (.854, .664, 1.278), (1.038, .741, .926), (1.223, .811, .520)],
    [ROOT[0], (.810, .649, 1.303), (.840, .709, .972), (.915, .741, .572)],
]
# 羽ばたきの中心を翼の張り出した側に置き、低く振り下ろす技でも第三指を床から離す。
ELBOW = (.505, .353, 1.451)
BONES.update({
    'wingAL': ('chest', (.707, .267, 1.495), ELBOW),
    'wingBL': ('wingAL', ELBOW, WRIST),
    'wing1L': ('wingBL', (.915, .485, 1.225), FINGERS[1][-1]),
    'wing2L': ('wingBL', (.909, .573, 1.296), FINGERS[3][-1]),
    'wing3L': ('wingBL', (.831, .603, 1.313), FINGERS[4][-1]),
})


def wings():
    w = Part('wingbone', voxel=.00565, tris=922)
    c = Part('wingclaw', voxel=.0034, tris=120)
    w.bones = c.bones = dragon.WING
    w.chain([(*p, r) for p, r in zip([WRIST] + ROOT[1:], (.051, .048, .047, .055, .061, .075))],
            n=4, k=.012, mirror=True)
    for line, r in zip(FINGERS, (.022, .012, .023, .014, .014)):
        w.chain([(*p, s) for p, s in zip(line, (r * 1.14, r, r * .62, .003))],
                n=4, k=.007, mirror=True)
    c.chain([(.795, .551, 1.750, .043), (.771, .542, 1.802, .035), (.719, .575, 1.879, .003)],
            n=4, k=.006, mat='claw', mirror=True)
    return w, c


def foot_claws():
    feet = Part('claws_foot', voxel=.0037, tris=476)
    spur = Part('spur', voxel=.0048, tris=84)
    feet.bones = spur.bones = dragon.LEG
    for x, y, dx, size in dragon.TOES:
        feet.chain([(x, y + .020, .059, .034 * size),
                    (x + .23 * dx, y - .034, .065, .038 * size),
                    (x + .73 * dx, y - .090 * size, .043, .033 * size),
                    (x + dx, y - .111 * size, .024, .007)],
                   n=3, k=.002, mat='claw', mirror=True)
    spur.cone((.410, .042, .372), (.422, .145, .364), .050, .017,
              k=.004, mat='claw', mirror=True)
    return feet, spur


def tail_part():
    tail = Part('tail', voxel=.0064, tris=754, only=True)
    tail.bones = ['hips', 'spine'] + dragon.TAIL
    tail.chain(TAIL, n=5, k=.014, mat='back')
    # 正面では一枚の刃に、横からは三つの先端が見えるよう両側の稜に厚みをつける。
    for sign in (-1, 1):
        tail.chain([(.479, 1.089 + sign * .043, .481, .028),
                    (.599, 1.153 + sign * .108, .457, .036),
                    (.693, 1.197 + sign * .124, .390, .025),
                    (.825, 1.237 + sign * .162, .276 - sign * .027, .003)],
                   n=4, k=.012, mat='violet')
    return tail


def parts():
    body, _ = dragon.body_parts()
    body.tris = 1970
    # 膝は太腿とひと続きに彫り、屈曲時も稜が関節に沿うようにする。
    body.add(dragon.Ridge([
        (.199, -.154, .790), (.329, -.142, .834), (.474, -.113, .679),
        (.530, -.119, .573), (.484, -.174, .456), (.371, -.232, .453),
        (.276, -.215, .503), (.248, -.250, .618), (.385, -.267, .622),
        (.345, -.032, .544),
    ], .012), k=.026, mirror=True)
    body.ball((.270, -.015, .773), (.157, .135, .217), rot(16, -32, 0), k=.033, mirror=True)
    body.cone((.393, -.089, .436), (.441, .051, .176), .110, .099, k=.029, mirror=True)
    return [body, *arms(), *dragon.head_parts(), *foot_claws(), tail_part(), *wings()]


def sheets():
    webs = []
    base = [ROOT[-1], (.149, .174, 1.334), (.153, .179, 1.247)]
    for i, (scallop, sag, nu) in enumerate((
            (.143, .012, 5), (.156, .017, 6), (.177, .021, 6), (.216, .021, 6), (.239, .029, 7))):
        last = i == len(FINGERS) - 1
        webs.append(dict(name=f'web{i + 1}', mirror=True, out='wing_out', inn='wing_in',
                         facing=(0, 1, 0), bones=dragon.WING, a=FINGERS[i],
                         b=base if last else FINGERS[i + 1], top=ROOT if last else None,
                         scallop=scallop, sag=sag, res=(nu, 6)))
    for i in range(2):
        webs.append(dict(name=f'fin{i + 1}', mirror=True, out='fin', inn='fin',
                         facing=(0, 1, 0), bone='head', a=dragon.FINS[i], b=dragon.FINS[i + 1],
                         top=None, scallop=.20, sag=.008, res=(5, 4)))
    return webs


def rgb(r, g, b):
    return np.array([r, g, b]) / 255.


def mix(a, b, w):
    return a + (b - a) * np.clip(w, 0., 1.)[:, None]


def band(x, width, blur=.003):
    return ss(width + blur, width - blur, np.abs(x))


INK = rgb(36, 55, 96)
DARK = rgb(70, 92, 132)
EDGE = rgb(89, 123, 174)
ICE = rgb(110, 153, 217)
PALE = rgb(151, 202, 255)
WHITE = rgb(243, 252, 255)
AQUA = rgb(6, 202, 255)


def belly(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    width = np.interp(z, [.53, .61, .79, .95, 1.13, 1.30, 1.42, 1.59, 1.72],
                      [.10, .159, .168, .156, .187, .212, .161, .113, .090])
    m = ss(.036, -.032, y + .095 * ss(1.45, 1.63, z)) * ss(.515, .551, z)
    d = x - width
    h = z - (.018 + .018 * ss(1.12, 1.35, z)) * (x / .19) ** 2
    row = np.interp(h, [.495, .61, .738, .831, .988, 1.174, 1.337, 1.503, 1.595, 1.71],
                    np.arange(10))
    return m * ss(.004, -.004, d), row % 1, d


def back(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    m = ss(.077, .168, y) * ss(.254, .158, x) * ss(.68, .85, z)
    v = (z + .95 * np.minimum(x, .11) - .61 * np.maximum(0, x - .11) - .863) / .177
    return m, v % 1


def tail_coords(P):
    x, y, z = P.T
    q = np.array(TAIL)
    u = y + .85 * x
    s = q[:, 1] + .85 * q[:, 0]
    height = np.interp(u, s, q[:, 2])
    radius = np.interp(u, s, q[:, 3])
    t = (z - height) / radius
    v = np.interp(u, [.11, .62, 1.16, 1.75, 2.1], [0, 3.4, 6.6, 10.0, 12.8])
    return u, t, (v + .41 * t) % 1


def displace(part, P, N):
    if part == 'body':
        m, f, _ = belly(P)
        b, v = back(P)
        return m * (.007 + .009 * (1 - f)) + b * .014 * (1 - v)
    if part == 'tail':
        u, t, f = tail_coords(P)
        return .007 * ss(1.67, .92, u) * (1 - f)
    return np.zeros(len(P))


def plates(P, C):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    m, f, border = belly(P)
    # 腹板はのどから下へ、空色、青、青紫、藤色。縁だけを白く透かす。
    ramp = np.array([(239, 230, 255), (164, 139, 255), (92, 84, 255), (69, 77, 255),
                     (56, 81, 255), (26, 94, 255), (9, 122, 255), (22, 131, 255),
                     (105, 215, 255), (136, 237, 255)]) / 255.
    stops = [.575, .665, .767, .912, 1.081, 1.222, 1.384, 1.519, 1.554, 1.695]
    b = np.stack([np.interp(z, stops, channel) for channel in ramp.T], 1)
    # 胸の上側を逆三角に切り返す。節の高さに沿って二重の光の線を走らせる。
    b = mix(b, rgb(70, 141, 255), .19 * ss(.54, .60, f))
    b = mix(b, PALE, .27 * ss(-.032, .004, border))
    b = mix(b, WHITE, .50 * ss(.909, .972, f))
    b = mix(b, rgb(63, 75, 206), .10 * ss(.052, .0, f))
    crest = z - .456 * x
    cut = ss(.006, -.007, crest - 1.225) * ss(1.104, 1.150, z)
    b = mix(b, rgb(24, 86, 255), .61 * cut)
    b = mix(b, rgb(70, 153, 255), .41 * band(crest - 1.223, .006))
    b = mix(b, PALE, .66 * band(z - .27 * x - 1.146, .005) * ss(.07, .17, x))
    b = mix(b, rgb(93, 70, 255), .45 * ss(.75, .82, z) * ss(.908, .813, z) * ss(.18, .06, x))
    c = mix(C, DARK, .91 * band(border, .010) * ss(.0, -.07, y))
    c = mix(c, b, m)
    # 背骨を頂点とした山形の節は肩甲骨の下で濃く、尾に向かって白く。
    w, v = back(P)
    # 背面の二重の山。肩甲骨に沿い、中央の白い稜から両脇の群青へ折り返す。
    h = z + .95 * np.minimum(x, .11) - .61 * np.maximum(x - .11, 0)
    lower = mix(ICE, WHITE, ss(.12, .24, v))
    lower = mix(lower, PALE, ss(.67, .72, v))
    upper = mix(rgb(45, 65, 106), DARK, ss(.29, .34, v))
    upper = mix(upper, EDGE, .81 * ss(.72, .77, v))
    upper = mix(upper, ICE, .69 * ss(1.454, 1.480, h))
    upper = mix(upper, WHITE, .69 * ss(.064, .026, x) * ss(1.466, 1.528, h))
    upper = mix(upper, PALE, .45 * band(h - 1.393, .010))
    upper = mix(upper, DARK, .72 * ss(.14, .19, x))
    scales = mix(lower, upper, ss(1.19, 1.25, h))
    scales = mix(scales, INK, .66 * ss(.074, .016, np.minimum(v, 1 - v)))
    return mix(c, scales, w)


def hide(P, N, arms):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    # 振り向いても読めるように、筋肉ごとの氷の面を法線に沿って塗り分ける。
    light = .69 * nz - .54 * ny - .31 * nx
    c = mix(DARK, EDGE, ss(-.42, -.29, light))
    c = mix(c, ICE, ss(.23, .33, light))
    c = mix(c, PALE, ss(.55, .65, light))
    c = mix(c, WHITE, .7 * ss(.874, .92, light))
    rear = ss(-.05, .39, ny)
    side = nz + .49 * nx
    r = mix(rgb(50, 67, 108), DARK, ss(-.17, -.08, side))
    r = mix(r, ICE, ss(.43, .54, side))
    r = mix(r, WHITE, ss(.67, .76, side))
    # 翼の下にのぞく肩甲骨と腿の裏には、稜の白を残して濃い青を置く。
    if arms:
        a = z - .74 * (x - .27)
        r = mix(r, INK, .66 * ss(1.31, 1.20, z) * ss(.02, -.43, nz))
        r = mix(r, WHITE, .85 * band(a - 1.218, .021) * ss(1.139, 1.245, z))
    else:
        femur = z + 1.28 * (x - .31)
        thigh = ss(.421, .558, z) * ss(.94, .783, z) * ss(.09, .217, x)
        r = mix(r, rgb(53, 71, 113), .74 * thigh * ss(.69, .57, femur))
        r = mix(r, ICE, .83 * thigh * band(femur - .712, .079))
        r = mix(r, WHITE, .79 * thigh * band(femur - .74, .022 + .061 * ss(.3, .48, x), .008))
        r = mix(r, INK, .49 * ss(1.0, 1.2, z) * ss(.09, .25, x))
    c = mix(c, r, rear)
    if arms:
        front = ss(.18, -.31, ny)
        shoulder = ss(1.277, 1.371, z + .21 * (x - .23))
        c = mix(c, PALE, .72 * front * ss(1.17, 1.22, z))
        c = mix(c, ICE, .96 * front * band(z + .63 * (x - .244) - 1.304, .019))
        c = mix(c, WHITE, .86 * front * shoulder * band(z + .50 * (x - .246) - 1.395, .011)
                * band(x - .241, .046))
        c = mix(c, WHITE, .76 * front * band(z + .59 * x - 1.458, .033)
                * band(z - .64 * x - 1.112, .033))
        c = mix(c, DARK, .70 * ss(.969, .903, z) * ss(-.16, -.70, ny))
        elbow = z - 1.151 - .44 * (x - .381)
        c = mix(c, DARK, .81 * band(elbow, .007))
        c = mix(c, EDGE, .64 * band(z + .24 * x - 1.057, .006) * front)
        glint = -.22 * nx - .79 * ny + .57 * nz
        c = mix(c, WHITE, .75 * ss(.945, .979, glint) * (1 - shoulder))
        return c
    ankle = ss(.467, .420, z) * ss(.073, .124, z)
    c = mix(c, DARK, .93 * ankle)
    c = mix(c, INK, .59 * ankle * ss(.337, .410, z))
    c = mix(c, ICE, .88 * band(z + .36 * (x - .425) - .174, .030, .004) * ss(.30, -.18, ny))
    c = mix(c, EDGE, .77 * ss(.127, .097, z) * ss(.07, -.38, nz))
    c = mix(c, DARK, .84 * ss(.117, .070, z) * ss(-.22, -.246, y))

    # 大腿骨に沿った六角の氷面。内側から外側へ折れて、膝の縁で青く落ちる。
    front = ss(.19, -.13, ny) * ss(.13, .215, x) * ss(.371, .437, z) * ss(.98, .809, z)
    a = z + .86 * x
    b = z - .89 * x
    upper = ss(.287, .304, b)
    c = mix(c, EDGE, .72 * front)
    c = mix(c, ICE, .75 * front * ss(.235, .260, b))
    facet = ss(.848, .882, a) * ss(1.195, 1.148, a)
    c = mix(c, PALE, .89 * front * upper * facet)
    c = mix(c, WHITE, .94 * front * band(b - .416, .081)
            * band(a - 1.004, .062 + .044 * ss(.30, .48, b)) * ss(.075, -.124, y))
    knee = ss(.807, .833, a) * ss(.973, .943, a)
    c = mix(c, ICE, .89 * front * knee * band(b - .177, .071))
    c = mix(c, PALE, .96 * front * band(a - .901, .064) * band(b - .212, .055))
    rim = z + .47 * (x - .387)
    c = mix(c, ICE, .88 * front * ss(.532, .554, rim) * ss(.205, .155, b))
    c = mix(c, DARK, .92 * front * ss(.487, .451, z))
    c = mix(c, DARK, .91 * front * ss(.518, .493, rim))
    c = mix(c, EDGE, .97 * front * band(rim - .478, .039) * ss(.406, .421, x))
    c = mix(c, ICE, .77 * front * band(rim - .486, .032) * ss(.452, .484, x))
    c = mix(c, INK, .56 * front * band(rim - .455, .013))
    return plates(P, c)


def face(P, N):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    lit = nz - .39 * ny
    front = ss(-.127, -.25, y)
    c = mix(DARK, EDGE, ss(-.42, -.23, lit))
    c = mix(c, rgb(97, 137, 197), ss(-.05, .05, lit))
    c = mix(c, ICE, .42 * ss(.84, .95, lit))
    c = mix(c, PALE, ss(.08, .52, ny) * ss(.06, .58, nz))
    c = mix(c, EDGE, ss(.170, .201, x) * ss(1.914, 1.877, z))
    # 氷の冠の反射面を角の先から眉へつなげる。
    brow = z - .79 * (x - .10) - 1.866
    stripe = ss(-.016, .003, brow) * ss(.056, .010, brow)
    c = mix(c, DARK, .76 * stripe * ss(.119, .192, x) * ss(.023, -.14, y))
    plane = z - .22 * (x - .090)
    c = mix(c, PALE, .94 * ss(1.987, 1.996, plane) * ss(.103, -.065, y))
    c = mix(c, WHITE, .71 * band(plane - 2.008, .005) * ss(.124, .219, x))
    # 中央の稜は面の向きによって白と水色を切り替える。
    diamond = x + .417 * np.abs(z - 1.967)
    c = mix(c, PALE, .48 * ss(.080, .026, diamond) * front)
    c = mix(c, WHITE, .93 * ss(.035, .027, diamond) * front)
    c = mix(c, PALE, .45 * band(z - .67 * x - 1.876, .018) * front * ss(.0, .10, x))
    c = mix(c, PALE, .56 * ss(-.425, -.495, y) * ss(1.66, 1.738, z))
    # 顎へ折れる頬の薄い青い稜。
    cheek = z - .98 * x - 1.568
    c = mix(c, DARK, .79 * band(cheek, .006) * ss(.081, .148, x) * ss(-.116, -.26, y))
    # 上まぶたを眉の稜に合わせ、下まぶたと虹彩の間に薄い青の三日月を残す。
    u = (x + y + .302) / .177
    t = np.clip(u, 0, 1)
    top = 1.813 + .074 * t
    low = 1.813 + .074 * t ** 4 - .006 * np.sin(np.pi * t)
    mask = band(u - t, .015, .013) * ss(.398, .428, x - y)
    rim = mask * ss(-.003, .001, top + .007 - z) * ss(-.003, .001, z - low + .004)
    c = mix(c, rgb(20, 32, 69), rim)
    inside = ss(-.001, .003, z - low) * ss(.005, .009, top - z)
    eye = mix(rgb(0, 145, 255), AQUA, ss(1.865, 1.817, z))
    iris = np.hypot((u - .48) / .226, (z - 1.853) / .038)
    eye = mix(eye, rgb(20, 42, 95), ss(1.06, .93, iris))
    eye = mix(eye, rgb(0, 128, 246), ss(.91, .72, iris) * ss(1.857, 1.824, z))
    eye = mix(eye, rgb(11, 20, 53), band(u - .453, .067, .021) * ss(1.823, 1.838, z))
    eye = mix(eye, WHITE, ss(1., .56, np.hypot((u - .595) / .066, (z - 1.839) / .006)))
    c = mix(c, eye, rim * inside)
    nostril = np.hypot((x - .033) / .013, (z - 1.716 - .88 * (x - .033)) / .0045)
    c = mix(c, rgb(55, 74, 120), ss(1.3, .75, nostril) * ss(-.42, -.46, y))
    line = 1.667 + .232 * (y + .49)
    return mix(c, INK, ss(.014, .008, z - line) * ss(-.114, -.187, y))


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    if part in ('body', 'arms'):
        return hide(P, N, part == 'arms')
    if part == 'head':
        return face(P, N)
    if part == 'jaw':
        inside = ss(-.470, -.449, y) * ss(1.71, 1.67, z)
        c = mix(C, ICE, ss(-.414, -.21, y) * ss(.92, -.38, nz))
        c = mix(c, INK, .70 * ss(.54, .81, nz))
        return mix(c, rgb(37, 64, 132), inside * ss(.27, .74, nz))
    if part == 'teeth':
        return mix(PALE, WHITE, ss(-.5, .2, -ny))
    if part == 'tail':
        u, t, f = tail_coords(P)
        c = mix(EDGE, ICE, ss(.05, .14, t))
        c = mix(c, WHITE, ss(.36, .58, t + .47 * ny) * ss(-.8, .18, ny))
        c = mix(c, EDGE, .55 * ss(.068, .012, np.minimum(f, 1 - f)) * ss(1.78, 1.3, u))
        under = mix(rgb(87, 51, 144), rgb(104, 86, 255), ss(1.27, 1.90, u))
        under = mix(under, rgb(199, 169, 255), ss(1.23, 1.56, u) * ss(.5, -.36, ny))
        c = mix(c, under, ss(-.22, -.32, t))
        c = mix(c, rgb(91, 85, 236), ss(1.23, 1.65, u) * band(t - .21, .18, .04))
        ridges = 1 - ss(.25, .72, C[:, 1])
        violet = mix(rgb(68, 44, 147), rgb(124, 93, 255), ss(-.42, .35, nz))
        violet = mix(violet, PALE, .67 * ss(.55, .78, nz))
        c = mix(c, violet, ridges)
        return mix(c, rgb(86, 72, 201), ss(1.85, 1.98, u))
    if part == 'wingbone':
        c = mix(DARK, EDGE, ss(-.49, -.29, nz + .37 * nx))
        c = mix(c, PALE, ss(.56, .71, nz - .25 * nx))
        root = ss(.918, .82, x)
        c = mix(c, EDGE, .85 * root * ss(.31, .52, x))
        c = mix(c, ICE, .75 * root * ss(.34, .42, nz - .62 * nx))
        c = mix(c, PALE, .46 * root * ss(.59, .66, nz - .65 * nx))
        return mix(c, WHITE, .88 * ss(.49, .84, ny + .15 * nz) * (1 - .38 * root))
    if part in ('wingclaw', 'claws_hand', 'claws_foot', 'spur'):
        c = mix(rgb(54, 119, 169), AQUA, ss(-.84, -.62, nz))
        c = mix(c, rgb(94, 235, 255), .54 * ss(.67, .81, nz - .22 * nx))
        c = mix(c, WHITE, .53 * ss(.969, .991, .62 * nz - .74 * ny - .26 * nx))
        return mix(c, DARK, .76 * ss(.79, .95, np.abs(nx)))
    return C


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV.T
    edge = ss(.09, .015, np.minimum(u, 1 - u))
    if name.startswith('fin'):
        c = mix(rgb(0, 122, 255), rgb(0, 179, 255), ss(.68, .91, u + v))
        c = mix(c, WHITE, .34 * band(u + .25 * v - .62, .069, .014))
        c = mix(c, DARK, .76 * edge)
    elif side == 'out':
        c = mix(WHITE, PALE, ss(.61, .78, v + .11 * u))
        c = mix(c, ICE, .84 * ss(.74, .97, v))
        c = mix(c, PALE, .58 * ss(.52, .86, v) * band(u + .23 * v - .64, .142, .018))
        c = mix(c, EDGE, .45 * edge)
    elif name in ('web1', 'web2'):
        c = mix(EDGE, ICE, ss(.072, .102, u - .16 * v))
        c = mix(c, PALE, ss(.24, .27, u - .32 * v))
        c = mix(c, WHITE, .91 * band(u - .18 * v - .54, .113, .018))
        c = mix(c, EDGE, ss(.47, .51, v + .33 * u) * ss(.85, .75, u) * ss(.47, .36, u))
    else:
        c = mix(PALE, rgb(17, 109, 255), ss(.424, .464, v - .19 * (u - .5)))
        c = mix(c, ICE, .78 * ss(.36, .32, u))
        c = mix(c, WHITE, .48 * band(u + .27 * v - .54, .027, .012))
        c = mix(c, EDGE, .68 * edge)
    return c, lambda q: np.zeros(len(q)), np.full(len(P), .72)


def detail(part, HP, HN, Scales, noise):
    # 光沢は氷の稜と爪に集め、広い面には色を残す。
    roughness = .42 if part in ('wingclaw', 'claws_hand', 'claws_foot', 'spur') else .70

    def surface(q):
        n = len(q)
        return np.zeros(n), np.ones(n), np.full(n, .5), np.full(n, roughness)
    return surface
