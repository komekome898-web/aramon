"""ワーム。小麦色の額、二対の目と鎌状の牙、尾まで重なる山形の甲。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from sculpt import Part, rot, smoothstep as ss

NAME = 'warm'
MOTION = 'crawler'
CRISP = True
EXTRA = {'glow': .70, 'dim': .51, 'bound': 1.87}
SHADE = (.73, .58, .47)
PALETTE = {
    'skin': (162, 88, 46), 'honey': (190, 117, 66), 'amber': (129, 69, 35),
    'spot': (76, 41, 24), 'ink': (56, 25, 15), 'rim': (254, 203, 140),
    'cream': (255, 226, 169), 'sand': (163, 139, 103), 'milk': (255, 255, 222),
    'eye': (60, 27, 18), 'pupil': (32, 8, 6), 'white': (255, 255, 249),
    'gum': (246, 103, 83), 'mouth': (92, 33, 31), 'lip': (99, 55, 30),
    'shell': (139, 83, 54), 'ivory': (255, 244, 200), 'peach': (240, 167, 119),
    'foot': (84, 44, 26), 'tusk': (233, 238, 253), 'horn': (243, 219, 176),
}
BONES = {
    'hips':  (None,    (0, .34, .50), (0, .05, .52)),
    'spine': ('hips',  (0, .10, .50), (0, -.16, .50)),
    'chest': ('spine', (0, -.16, .50), (0, -.44, .50)),
    'head':  ('chest', (0, -.46, .50), (0, -1.05, .52)),
    'jaw':   ('head',  (0, -.78, .32), (0, -1.18, .21)),
    'clawL': ('head',  (.62, -.82, .42), (.68, -1.20, .31)),
    'tail1': ('hips',  (0, .52, .46), (0, .84, .38)),
    'tail2': ('tail1', (0, .84, .38), (0, 1.24, .34)),
}
BONE_R = {'hips': .45, 'spine': .45, 'chest': .45, 'head': .40, 'jaw': .2,
          'claw': .12, 'tail1': .40, 'tail2': .32}
TEXEL = {'head': 1.65, 'jaw': 1.15, 'eyes': 2.3, 'feet': .73, 'tusk': 1., 'horn': .94}
TRUNK = ['hips', 'spine', 'chest', 'tail1', 'tail2']


# 歯の頂点と甲の折り返しを残すため、断面をつないだ立体も Part として彫る。
# 断面の両端は正中線。片側を焼き、もう片側はビルダーが鏡映する。
class Loft(Part):
    def __init__(self, name, rows, tris, bone=None):
        super().__init__(name, voxel=.001, tris=tris, bone=bone)
        self.rows = rows

    def mesh(self, half):
        # 細い先端にも胴と同じ数の点を集めると、簡略化で頬や歯が失われる。
        # 弧長に合わせて各列の点数を変え、隣り合う列を端から順に縫う。
        step = .013 if self.name == 'body' else .0078
        rows = np.asarray(self.rows)
        lines = []
        for a, b in zip(rows, rows[1:]):
            n = max(1, int(np.ceil(np.max(np.linalg.norm(a-b, axis=1))/step)))
            for t in np.arange(n)/n:
                lines.append(a+(b-a)*t)
        lines.append(rows[-1])
        first = (rows[0, 0]+rows[0, -1])*.5
        last = (rows[-1, 0]+rows[-1, -1])*.5
        verts, tris = [first[None, :]], []
        offset = 0
        # 両端は一点で閉じる。
        for r in lines[1:-1] + [None]:
            if r is None:
                pts = last[None, :]
            else:
                d = np.r_[0., np.linalg.norm(np.diff(r, axis=0), axis=1).cumsum()]
                u = np.linspace(0, d[-1], max(4, round(d[-1]/step)+1))
                pts = np.stack([np.interp(u, d, q) for q in r.T], axis=1)
            n, m = len(verts[-1])-1, len(pts)-1
            order = np.argsort(np.r_[(np.arange(n)+.5)/max(n, 1),
                                      (np.arange(m)+.5)/max(m, 1)]) < n
            a = offset + np.cumsum(order) - order
            b = offset + n+1 + np.cumsum(~order) - (~order)
            tris.append(np.c_[a, np.where(order, a+1, b+1), b])
            verts.append(pts)
            offset += n+1
        return np.vstack(verts), np.vstack(tris)

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index('skin')] = 1
        return w


def subdivide(knots, n):
    return np.interp(np.arange((len(knots)-1)*n+1)/n, np.arange(len(knots)), knots)


# 上あごの大きな切れ込み。各歯の幅と上下のかみ合わせを個別に決める。
BITE_X = np.array([0, .109, .151, .188, .285, .352, .391, .421, .455, .499, .533, .60])
UPPER = [.218, .276, .238, .272, .282, .301, .243, .314, .346, .341, .353, .359]
LOWER = [.217, .228, .233, .242, .261, .299, .242, .314, .344, .34, .352, .358]


def face():
    a = subdivide(np.r_[np.arcsin(BITE_X/.6), np.linspace(np.pi/2, np.pi, 10)[1:]], 7)
    sn, cs = np.sin(a), np.cos(a)
    high = np.interp(.6*sn, BITE_X, UPPER)
    low = np.interp(.6*sn, BITE_X, LOWER)
    high = np.where(cs > 0, high, .359)
    low = np.where(cs > 0, low, .358)

    def ring(w, depth, centre, z):
        return np.stack((w*sn, centre-depth*cs, np.broadcast_to(z, a.shape)), 1)

    # 内側から上唇へ折り返し、鼻先をふっくら張らせて額に絞り込む。
    h = [ring(.006, .005, -.68, .329), ring(.24, .21, -.68, .315),
         ring(.446, .405, -.68, .285), ring(.537, .476, -.68, low+.006),
         ring(.577, .501, -.68, low-.006), ring(.588, .514, -.68, high+.003),
         ring(.600, .522, -.68, high), ring(.605, .525, -.68, high+.014),
         ring(.612, .536, -.68, .50*high+.221), ring(.619, .552, -.675, .457)]
    # 高さ、半幅、前後の半径、中心位置。額の先端は甲から連続する象牙色。
    crown = np.array([
        (.457, .619, .552, -.675), (.53, .612, .558, -.668),
        (.618, .600, .542, -.65), (.715, .571, .512, -.629),
        (.789, .526, .485, -.596), (.88, .449, .458, -.552),
        (.972, .369, .415, -.508), (1.076, .292, .357, -.455),
        (1.14, .240, .304, -.426), (1.21, .156, .219, -.39),
        (1.259, .094, .153, -.355), (1.278, .064, .106, -.334),
        (1.299, .051, .081, -.325), (1.394, .024, .038, -.309),
        (1.498, .003, .004, -.291)])
    profile = PchipInterpolator(crown[:, 0], crown[:, 1:])
    for z in subdivide(crown[:, 0], 5)[1:]:
        w, d, cy = profile(z)
        r = ring(w, d, cy, z)
        brow = np.exp(-((a-.87)/.43)**2 - ((z-.729)/.115)**2)
        r[:, 0] += .029*brow*sn
        r[:, 1] -= .036*brow*cs
        h.append(r)
    # あごは独立。閉じたときも谷にだけ少し紅色がのぞく。
    j = [ring(.005, .004, -.875, .071), ring(.224, .159, -.864, .084),
         ring(.375, .268, -.839, .114), ring(.484, .363, -.794, .164),
         ring(.547, .429, -.746, .195 + .035*sn**2),
         ring(.586, .498, -.69, .65*low+.056),
         ring(.601, .517, -.68, low-.008), ring(.596, .516, -.68, low+.004),
         ring(.563, .5, -.68, low+.008), ring(.505, .443, -.68, .261),
         ring(.354, .32, -.68, .297), ring(.008, .006, -.68, .322)]
    # あごの底と口蓋は、中心で平らに接する放物面で閉じる。
    def round_end(a, b):
        pole = a[[0, -1]].mean(0)
        rows = []
        for t in np.linspace(0, 1, 7, endpoint=False):
            section = pole[None, :] + t*(b-pole[None, :])
            section[:, 2] = pole[2]+t*t*(b[:, 2]-pole[2])
            rows.append(section)
        return rows

    h = round_end(h[0], h[1]) + h[1:]
    j = round_end(j[0], j[1]) + j[1:-1] + round_end(j[-1], j[-2])[::-1]
    return Loft('head', h, 1850, 'head'), Loft('jaw', j, 740, 'jaw')


# 甲を横に切ったときの山形。頂から裾の尖りを経て、腹の正中まで。
# 長手方向は前が狭く、肩で一度広がってから尾に向かってすぼまる。
BANDS = np.array([-.565, -.31, -.082, .139, .343, .530, .705, .861, 1.002, 1.13, 1.239])
WIDTH = [.34, .573, .627, .683, .751, .795, .779, .707, .603, .453, .336]
HEIGHT = [.751, 1.130, 1.181, 1.153, 1.064, .958, .874, .792, .721, .661, .61]
SECTION = [
    # 横比、頂までの比率、基準高、裾の垂れ
    (0, 1, .34, 0), (.105, .975, .34, 0), (.306, .889, .34, 0),
    (.57, .712, .34, 0), (.811, .504, .34, 0), (.955, .285, .34, 0),
    (1, .055, .34, .018), (.987, 0, .323, .077), (.916, 0, .319, .190),
    (.881, 0, .328, .098), (.856, 0, .306, 0), (.844, 0, .181, 0),
    (.762, 0, .089, 0), (.609, 0, .052, 0), (0, 0, .040, 0),
]
SWELL = PchipInterpolator([0, .12, .56, .77, .855, .952, 1], [0, .27, .83, 1, .93, .41, 0])
SPAN = PchipInterpolator(BANDS, WIDTH)
ROOF = PchipInterpolator(BANDS, HEIGHT)


def sweep(x):
    return .12*x*x + .065*x


def carapace():
    curve = PchipInterpolator(np.arange(len(SECTION)), SECTION)
    r, f, base, fall = curve(np.linspace(0, len(SECTION)-1, 78)).T
    shoulder = .071*ss(.006, .242, f)*ss(.86, .143, f)
    rings = []
    # 頭を反らすと見える前胸も、丸みを持たせてあごの下に収める。
    for t in np.linspace(np.pi/2-.01, 0, 15, endpoint=False):
        x = r*WIDTH[0]*np.cos(t)
        z = .414+(base+(HEIGHT[0]-base)*f+.066*ss(.29, .04, base)-.414)*np.cos(t)
        rings.append(np.stack([x, BANDS[0]-.229*np.sin(t)+sweep(x), z], 1))
    for a, b in zip(BANDS, BANDS[1:]):
        for t in np.linspace(0, 1, 26, endpoint=False):
            y = a+(b-a)*t
            p = SWELL(t)
            x = r*(SPAN(y)+.049*p*ss(.15, .29, base))
            x *= 1-.168*ss(.04, .74, f)*ss(.63, .008, y)
            z = base + (ROOF(y)+.049*p-base)*f - fall*p
            # 肩の張りから裾にかけて立ち上げ、尾へ向かうほど甲を深くかぶせる。
            z += shoulder*ss(.148, .711, y)
            z += .056*ss(.668, 1.24, y)*ss(.31, .045, base)
            z += .066*ss(-.35, -.565, y)*ss(.29, .04, base)
            rings.append(np.stack([x, y+sweep(x), z], 1))
    # 尾の付け根は甲の下へ回り込む。
    top = base + (HEIGHT[-1]-base)*f + .056*ss(.31, .045, base) + shoulder
    for t in np.linspace(0, np.pi/2-.012, 13):
        x = r*WIDTH[-1]*np.cos(t)
        z = .331+(top-.331)*np.cos(t)
        rings.append(np.stack([x, BANDS[-1]+.126*np.sin(t)+sweep(x), z], 1))
    shell = Loft('body', rings, 3350)
    shell.bones = TRUNK
    return shell


# 各目の接平面に合わせ、長軸を内側へ傾ける。着色にも同じ局所座標を使う。
EYES = [
    ((.430, -1.005, .714), (.094, .057, .109), rot(-14, 0, 30) @ rot(0, -34)),
    ((.545, -.936, .558), (.056, .045, .056), rot(-7, 0, 44) @ rot(0, -30)),
]


def tail_horn():
    # 丸い腹から根元を扇形に広げ、稜が少し後ろへ反る尾角に絞る。
    rings = np.array([
        (.164, .026, .022, 1.188), (.209, .138, .103, 1.209),
        (.288, .226, .155, 1.239), (.340, .206, .161, 1.261),
        (.391, .166, .145, 1.305), (.482, .125, .110, 1.355),
        (.600, .072, .070, 1.393), (.762, .023, .027, 1.424),
        (.862, .002, .002, 1.434)])
    a = np.linspace(0, np.pi, 57)
    profile = PchipInterpolator(rings[:, 0], rings[:, 1:])
    sections = []
    for z in subdivide(rings[:, 0], 4):
        w, d, cy = profile(z)
        sections.append(np.stack((w*np.sin(a), cy-d*np.cos(a), np.full_like(a, z)), 1))
    return Loft('horn', sections, 320, 'tail2')


def parts():
    h, j = face()
    e = Part('eyes', voxel=.0044, tris=580, bone='head')
    for centre, radius, frame in EYES:
        e.ball(centre, radius, frame, mat='eye', mirror=True, k=.001)

    t = Part('tusk', voxel=.0065, tris=640, bone='claw')
    t.chain([(.580, -.790, .400, .106), (.675, -.925, .384, .108),
             (.709, -1.035, .375, .113), (.716, -1.134, .334, .082),
             (.681, -1.216, .285, .047), (.618, -1.263, .259, .024),
             (.553, -1.302, .237, .002)], n=4, k=.008, mat='tusk', mirror=True)

    # 両脇の小さい節と、甲の下に並ぶ短い足。
    f = Part('feet', voxel=.010, tris=1020)
    f.bones = TRUNK
    f.cone((.543, -.406, .461), (.583, -.540, .587), .122, .124, k=.016, mirror=True)
    f.ball((.614, -.58, .621), (.099, .151, .055), rot(12, 7, 0), k=.017, mirror=True)
    f.chain([(.597, -.57, .514, .091), (.683, -.549, .407, .117),
             (.752, -.446, .351, .136), (.801, -.484, .286, .107)],
            n=3, k=.018, mirror=True, mat='cream')
    f.ball((.814, -.601, .250), (.119, .144, .101), rot(0, 21, -8),
           k=.012, mirror=True, mat='foot')
    for y, x in ((-.351, .362), (-.04, .426), (.278, .47), (.588, .501), (.947, .509)):
        f.cone((x, y, .201), (x+.014, y-.024, .096), .129, .094,
               k=.026, mat='cream', mirror=True)
        f.ball((x+.013, y-.039, .052), (.106, .113, .052),
               mat='foot', k=.012, mirror=True)

    return [carapace(), f, h, j, e, t, tail_horn()]


def sheets():
    return []


def mix(a, b, t):
    return a + (b-a)*np.clip(t, 0, 1)[:, None]


def band(d, width, soft=.0025):
    return ss(width+soft, width-soft, np.abs(d))


def oval(x, z, cx, cz, w, h, slope=0):
    return np.hypot((x-cx)/w, (z-cz-slope*(x-cx))/h)


def crest(x):
    return .691 + .121*np.exp(-(x/.132)**2) + .134*np.exp(-((x-.387)/.180)**2)


def ridge(x):
    return 1.068 - .608*(np.hypot(x, .046) - .046)


def displace(part, P, N):
    if part == 'head':
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        line = np.maximum(np.exp(-((z-crest(x))/.022)**2),
                          np.exp(-((z-ridge(x))/.024)**2))
        return .010*line*ss(-.42, -.78, y)
    return np.zeros(len(P))


def paint_head(C, x, y, z, N, col):
    # 麦色の額の下、目の間から口へ白い帯が回り込む。
    fr = ss(-.35, -.62, y)
    cheek = .534 + .131*ss(.015, .369, x) + .067*ss(.49, .592, x)
    hull = ss(cheek-.004, cheek+.004, z)
    C = mix(C, col['honey'], .32*ss(-.10, .45, N[:, 2]))
    C = mix(C, col['amber'], .54*ss(.4, .68, x))
    C = mix(C, col['honey'], ss(cheek+.125, cheek, z)*.66)
    C = mix(C, col['cream'], 1-hull)
    bib = ss(.396, .411, z-.036*ss(.09, .34, x))*ss(.38, .299, x-.1*(z-.47))
    C = mix(C, col['milk'], (1-hull)*np.maximum(bib*fr, .85*ss(.486, .692, z)))
    C = mix(C, col['skin'], .15*band(z-cheek, .006)*fr)
    C = mix(C, col['milk'], .57*band(z-.36-.048*ss(.03, .324, x), .003)*fr)

    # 山形の縁と、目の上へ張り出すひとまわり濃い小甲。
    d = z-crest(x)
    e = z-ridge(x)
    # 目の上に重なる甲の小口。稜の谷を境に明るい面と暗い面に分かれる。
    corner = x-.159
    wing = ss(-.003, .003, corner)*ss(.362, .267, x)
    above = ss(.0, .006, d)*ss(.03, .006, d-np.maximum(0, .046-3*(x-.26)**2))
    below = ss(.016, .0, z-.729+.46*corner)*ss(.607, .645, z-.34*corner)
    crease = ss(.019, .0, np.abs(corner-.16*(z-.712))-.09*(z-.62))
    C = mix(C, col['amber'], .78*wing*(.89*above + .85*below)*hull)
    C = mix(C, col['amber'], .79*crease*ss(.729, .72, z)*ss(.589, .62, z))
    C = mix(C, col['amber'], .40*band(d+.009, .007)*hull)
    C = mix(C, col['rim'], .83*band(d, .0045)*hull)
    C = mix(C, col['amber'], .45*band(e+.008, .012)*hull)

    # 額の稜線に沿って小さくなる斑点。横の斑は甲に沿って斜めに寝かせる。
    for cx, cz, w, h, slope, fade in (
        (0, .963, .156, .116, 0, -.62),
        (0, 1.101, .068, .043, 0, -.50),
        (0, 1.192, .048, .035, 0, -.428),
        (0, 1.253, .033, .029, 0, -.372),
        (.324, .862, .063, .032, -.298, -.735),
        (.457, .839, .047, .028, -.55, -.672),
        (.245, 1.088, .049, .028, -.41, -.551),
        (.120, 1.211, .031, .014, -.46, -.394),
    ):
        r = oval(x, z, cx, cz, w, h, slope)
        r = np.hypot(r, np.maximum(y-fade, 0)/.057)
        front = ss(fade+.062, fade+.056, y)
        C = mix(C, col['rim'], .42*ss(1.10, 1, r)*front)
        C = mix(C, col['ink'], ss(1.035, .972, r)*front)
        ground = mix(col['spot'], col['amber'], .33*ss(cz+.32*h, cz-h, z))
        C = mix(C, ground, ss(.964, .841, r)*front)
    C = mix(C, col['rim'], (.29+.49*ss(.11, .165, x))*band(e, .006)*ss(.285, .245, x))
    for cx, cz, r in ((.156, 1.119, .016), (.142, 1.149, .011), (.169, .854, .013)):
        C = mix(C, col['rim'], .55*ss(r, r*.80, np.hypot(x-cx, z-cz))*fr)
    # 目のまわりの淡い縁取り。
    for (cx, cy, cz), size, frame in EYES:
        q = np.stack([x-cx, y-cy, z-cz], 1) @ frame / size
        C = mix(C, col['ivory'], ss(1.15, 1.06, np.linalg.norm(q, axis=1)))
    C = mix(C, col['horn'], ss(1.276, 1.282, z))
    C = mix(C, col['ivory'], .65*ss(1.276, 1.282, z)*band(x, .004))
    # うなじ側は重なる最初の甲の陰。
    C = mix(C, col['spot'], .83*ss(-.389, -.191, y)*ss(.85, 1.184, z))
    return C


def lips(C, x, y, z, col, upper):
    # 口の奥へ向かうにつれ臙脂色に。角の折り線も歯へつなげる。
    rad = np.hypot(x/.60, (y+.68)/.522)
    edge = np.interp(x, BITE_X, UPPER if upper else LOWER)
    edge = np.where(y < -.68, edge, .359)
    if upper:
        corner = ss(.546, .490, x)*ss(-.78, -.945, y)
        inside = np.maximum(ss(.996, .974, rad)*ss(edge+.023, edge+.002, z),
                            ss(.97, .88, rad)*ss(.371, .355, z))
        C = mix(C, col['mouth'], inside)
        C = mix(C, col['gum'], inside*ss(.927, .965, rad))
        line = band(z-edge-.007, .011)*ss(.956, .994, rad)
        mark = np.minimum(
            np.hypot(x-.499+.51*np.clip(z-.34, 0, .056), z-np.clip(z, .34, .396)),
            np.hypot(z-.396-.29*np.clip(x-.47, 0, .06), x-np.clip(x, .47, .53)))
        C = mix(C, col['lip'], np.maximum(line*corner, band(mark, .009)*ss(-.75, -.885, y)))
    else:
        inside = np.maximum(ss(edge-.009, edge+.001, z)*ss(1., .984, rad),
                            ss(.94, .79, rad)*ss(.205, .254, z))
        C = mix(C, col['mouth'], inside)
        C = mix(C, col['gum'], inside*ss(.3, .97, rad))
    return C


def paint_eyes(P, col):
    q = np.zeros_like(P)
    main = np.linalg.norm(P-EYES[1][0], axis=1) > .07
    for m, (centre, radius, frame) in zip([main, ~main], EYES):
        q[m] = (P[m]-centre) @ frame/radius
    u, v, h = q.T
    C = mix(col['eye'], col['spot'], .67*ss(.25, -.86, h))
    C = mix(C, col['pupil'], .85*ss(.84, .47, np.hypot(u+.11, h-.105)))
    C = mix(C, col['pupil'], .94*ss(-.59, -.12, v))
    # 暗い瞳の下に赤茶の三日月を残し、上に大きな光を一つ入れる。
    arc = ss(.699, .61, np.hypot(u, h)) * ss(.496, .574, np.hypot(u+.03, h-.23))
    C = mix(C, col['spot'], .88*arc*main)
    glint = np.hypot((u+.157)/.252, (h-.405)/.223)
    return mix(C, col['white'], ss(1.06, .89, glint)*ss(-.20, -.60, v))


def paint_shell(P, col):
    x, y, z = P.T
    u = y - sweep(x)
    v = np.interp(u, BANDS, np.arange(len(BANDS)))
    f = v % 1
    width = SPAN(np.clip(u, BANDS[0], BANDS[-1]))
    side = x/width
    # 甲ごとに日なたの稜、桃色の半陰、深い茶の隙間と三段に分ける。
    C = mix(col['skin'], col['peach'], ss(.05, .59, f))
    C = mix(C, col['ivory'], ss(.734, .881, f))
    C = mix(C, col['milk'], .89*ss(.824, .881, f))
    C = mix(C, col['shell'], .58*ss(.879, .975, f))
    shade = ss(.367, .98, side)*ss(.891, .34, z)
    C = mix(C, col['shell'], .87*shade)
    C = mix(C, col['spot'], .76*ss(.668, .409, z)*ss(.39, .862, side)*ss(1, .76, f))
    # 裾へ向かうほど茶色が深くなる。尖った下端にだけ明るい面を残す。
    toe = ss(.427, .266, z-.13*(f-.76))
    C = mix(C, col['spot'], .57*ss(.541, .379, z)*ss(.51, .87, side))
    C = mix(C, col['peach'], .48*toe*ss(.45, .84, f))
    C = mix(C, col['ink'], np.maximum(ss(.919, .976, f), ss(.114, .048, f)))
    # 肩側の甲は、額と連続した黄褐色。
    C = mix(C, col['skin'], .84*ss(.223, -.084, u))
    # 腹部はやわらかい薄茶。末端の甲の下から尾角の根元までつながる。
    soft = mix(col['sand'], col['cream'], .43+.49*ss(.124, .43, z))
    soft = mix(soft, col['cream'], .44*ss(.36, .85, f))
    folds = z-.57*x*x
    soft = mix(soft, col['sand'], .99*ss(.92, 1.226, u))
    soft = mix(soft, col['cream'], .265*ss(.954, 1.247, u)*ss(.17, .77, (folds/.057) % 1))
    # 末端の甲が尾角の左右へ落とす影。
    shade = ss(.583, .594, z+.982*x)*ss(1.223, 1.260, u)
    soft = mix(soft, col['spot'], .94*shade)
    cut = .317 - .173*SWELL(f)
    belly = np.maximum(ss(cut+.011, cut-.012, z), ss(1.231, 1.247, u))
    return mix(C, soft, belly)


def paint(part, P, N, C, noise):
    col = {k: np.array(v)/255 for k, v in PALETTE.items()}
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        C = paint_head(C, x, y, z, N, col)
        return lips(C, x, y, z, col, True)
    if part == 'jaw':
        C = mix(col['sand'], col['cream'], .54+.46*ss(.058, .196, z))
        return lips(C, x, y, z, col, False)
    if part == 'body':
        return paint_shell(P, col)
    if part == 'eyes':
        return paint_eyes(P, col)
    if part == 'feet':
        pad = mix(col['foot'], col['cream'], ss(.052, .068, z))
        # 脇の節には関節を一周する白い帯。先端の丸みは焦げ茶で残す。
        stripe = z-.28*(y+.54)+.15*(x-.744)
        flank = mix(col['foot'], col['shell'], .58*ss(.165, .327, stripe))
        flank = mix(flank, col['cream'], ss(.337, .351, stripe))
        flank = mix(flank, col['amber'], ss(.426, .439, stripe))
        flank = mix(flank, col['skin'], .77*ss(.442, .575, z))
        flank = mix(flank, col['honey'], .46*ss(.591, .644, z))
        return mix(pad, flank, ss(.57, .633, x)*ss(-.176, -.276, y) + ss(.331, .407, z))
    if part == 'tusk':
        # 牙の鎬で、冷たい影から乳白色の刃先へ切り替える。
        facet = -.36*N[:, 0]-.74*N[:, 1]+.22*N[:, 2]
        C = mix(col['tusk'], col['milk'], ss(.39, .51, facet))
        C = mix(C, col['white'], .93*ss(.48, .84, N[:, 2]))
        return mix(C, np.array([.71, .73, .83]), .73*ss(-.16, -.45, N[:, 2]))
    if part == 'horn':
        # 尾角の付け根は腹節と同じ色。両側の面を明るく、中央は落ち着いた象牙色。
        fold = z-.57*x*x
        C = mix(col['sand'], col['cream'], .27*ss(.17, .77, (fold/.057) % 1))
        join = z-.338-3.35*x*x
        edge = ss(.36, .76, np.abs(N[:, 0]))
        tusk = mix(np.array([.55, .47, .36]), col['horn'], .47*ss(.36, .87, z))
        tusk = mix(tusk, col['ivory'], (.48+.23*ss(.022, .071, join))*edge)
        C = mix(C, tusk, ss(-.009, .012, join))
        return mix(C, col['ivory'], .49*band(join+.014, .006))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'eyes': .19, 'tusk': .36, 'horn': .45, 'body': .47}.get(part, .54)

    def surface(q):
        if part == 'eyes':
            return np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
        grain = noise(q*[54, 25, 51])-.5
        return (.00046*grain, np.ones(len(q)), .5+.135*grain+.114*(noise(q*13)-.5),
                np.full(len(q), rough))
    return surface
