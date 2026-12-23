"""スエゾー。真ん丸な体いっぱいの一つ目と、頬まで上がった笑い口。"""
import numpy as np
from scipy.interpolate import CubicSpline
from sculpt import Part, smoothstep as ss

NAME = 'suezo'
MOTION = 'hopper'
CRISP = True
EXTRA = {'glow': 1.07, 'dim': .53}
SHADE = (.87, .73, .68)

PALETTE = {
    'skin': (255, 161, 1), 'lemon': (255, 204, 0), 'honey': (255, 137, 0),
    'gold': (244, 120, 0), 'shade': (178, 96, 6), 'light': (255, 247, 83),
    'back': (189, 141, 19), 'ochre': (149, 105, 21), 'olive': (138, 126, 49),
    'white': (255, 251, 241), 'pearl': (233, 215, 213), 'rim': (168, 108, 95),
    'iris': (57, 42, 1), 'amber': (103, 78, 0), 'yellow': (153, 131, 0), 'glint': (192, 160, 0),
    'pupil': (32, 22, 0), 'ink': (18, 7, 0),
    'mouth': (126, 36, 47), 'lip': (91, 30, 22),
    'tongue': (164, 44, 81), 'pink': (235, 44, 102),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}

Z = 1.263
EYE = (0, -.123, 1.311)
BONES = {
    'hips':  (None,    (0, .02, .06), (0, .02, .30)),
    'spine': ('hips',  (0, .02, .30), (0, .02, .58)),
    'head':  ('spine', (0, .0, .62), (0, .0, 1.90)),
    'jaw':   ('head',  (0, -.43, .968), (0, -.59, .85)),
    'lid':   ('head',  EYE, (0, -.123, 1.80)),
}
BONE_R = {'hips': .18, 'spine': .20, 'head': .50, 'jaw': .1, 'lid': .1}
TEXEL = {'body': 1., 'eye': 1.35, 'lid': .52, 'tongue': 1.20}


class Head:
    """口角の高さでほんの少し張り、あごに向けて丸く戻る頬。"""
    def bounds(self):
        return np.array([-.78, -.78, .52]), np.array([.78, .78, 2.])

    def dist(self, x, y, z):
        h = z - Z
        cheek = .020 * ss(.03, -.16, h) * ss(-.64, -.25, h)
        corner = .026 * np.exp(-((h + .055) / .070)**2 - ((y + .063) / .29)**2)
        corner += .009 * np.exp(-((h + .060) / .080)**2 - ((y + .35) / .14)**2)
        # 白目の下で上唇を引き、下唇からあごは前へ丸く張り出す。
        lip = .037 * np.exp(-((z-1.054)/.148)**2)
        chin = .052 * np.exp(-((z-.765)/.169)**2)
        depth = .99*y + (chin-lip) * ss(-.20, -.57, y)
        return np.sqrt(x*x + depth*depth + h*h) - (.737 + cheek + corner)


class Leg:
    # 足の裏から、丸い先、くびれ、太い付け根へ。半径の二乗をつなぐ。
    profile = np.array([
        (.000, .000), (.010, .079), (.033, .125), (.068, .145),
        (.117, .148), (.184, .143), (.222, .139), (.241, .136),
        (.268, .141), (.360, .161), (.458, .186), (.563, .215),
        (.665, .229), (.710, .200),
    ])
    r2 = CubicSpline(profile[:, 0], profile[:, 1]**2)

    def bounds(self):
        return np.array([-.24, -.25, 0]), np.array([.24, .27, .71])

    def dist(self, x, y, z):
        y0 = .018 - .045 * ss(.25, .04, z)
        r2 = x*x + ((y-y0) / (1 + .13 * ss(.28, .08, z)))**2
        return (r2 - self.r2(z)) / np.sqrt(4*r2 + self.r2(z, 1)**2 + .0001)


def eye_edges(x):
    u = (x/.610)**2
    return 1.704 - u*(.269 + u*(.081 + .088*u)), 1.044 + u*(.154 + .068*u)


def rounded_max(a, b, k):
    return np.maximum(a, b) + np.maximum(k - np.abs(a-b), 0)**2 / (4*k)


def smile(x, z, radius):
    """口角の手前で少し広がってから、丸いえくぼへ。くり抜きと塗りに共用。"""
    # 中央は正面へ、両端は頬の法線に沿って開き、横顔でも溝の縁を丸く残す。
    x = np.abs(x)
    x = x + .72*(.756-radius)*ss(.39, .59, x)
    u = (x/.647)**2
    top = .984 + u*(.162 + .065*u)
    bottom = .776 + u*(.367 + .068*u) - .012*np.exp(-((u-.79)/.18)**2)
    d = rounded_max(z-top, bottom-z, .018)
    corner = np.hypot(1.42*(x-.638), z-1.207) - .024
    return -rounded_max(-d, -corner, .022)


class Opening:
    """目と口を、上下の弧と同心球でくり抜く。奥行きは頬に沿って浅くなる。"""
    def __init__(self, eye):
        self.eye = eye

    def bounds(self):
        return np.array([-.70, -.82, .72]), np.array([.70, -.15, 1.74])

    def dist(self, x, y, z):
        r = np.sqrt(x*x + y*y + (z-Z)**2)
        if self.eye:
            a, b = eye_edges(x)
            d = rounded_max(z-a, b-z, .030)
            depth = .619
        else:
            d = smile(x, z, r)
            depth = .689 + .033*(x/.65)**2
        return rounded_max(d, depth-r, .035)


class LidEdge:
    def bounds(self):
        return np.array([-.80, -.80, .48]), np.array([.80, .80, 1.74])

    def dist(self, x, y, z):
        upper, _ = eye_edges(np.clip(x, -.61, .61))
        return z - upper - .012


class Tongue:
    """下唇に沿って両端が持ち上がる舌。"""
    def bounds(self):
        return np.array([-.36, -.72, .74]), np.array([.36, -.30, 1.08])

    def dist(self, x, y, z):
        u = x / .346
        h = z - (.879 + .082*u*u)
        v = h / (.082 - .028 * np.minimum(u*u, 1))
        r = np.sqrt(x*x + y*y + (z-Z)**2)
        w = (r - .679 - .012*u*u) / .043
        return (u**6 + np.abs(v)**2.6 + w*w - 1) * .04


def parts():
    # 反射の形が左右で違うので、体と眼球は左右をまとめて展開する。
    body = Part('body', voxel=.0068, tris=5670, only=True)
    body.bones = ['hips', 'spine', 'head']
    body.add(Head())
    body.add(Leg(), k=.046)
    body.add(Opening(True), cut=True, k=.018)
    body.add(Opening(False), cut=True, k=.022)

    # 眼球とまぶたは同心。まばたきでは薄い球冠が眼球の外を滑る。
    eye = Part('eye', voxel=.006, tris=1190, bone='head', only=True)
    eye.ball(EYE, (.651, .573, .573), mat='white')
    eye.box((0, .30, Z), (.80, .55, .80), cut=True, k=.01)
    lid = Part('lid', voxel=.007, tris=1060, bone='lid', only=True)
    lid.ball(EYE, (.670, .597, .597))
    lid.add(LidEdge(), cut=True, k=.009)
    lid.box((0, .96, Z), (.80, .60, .80), cut=True, k=.01)

    tongue = Part('tongue', voxel=.0045, tris=540, bone='jaw')
    tongue.add(Tongue(), mat='tongue')
    return [body, eye, lid, tongue]


def sheets():
    return []


def displace(part, P, N):
    if part == 'tongue':
        x, y, _ = P.T
        return -.008 * ss(.023, .002, np.abs(x)) * ss(-.49, -.55, y)
    return np.zeros(len(P))


def mix(base, target, amount):
    c = COL[target] if isinstance(target, str) else target
    return base + (c-base) * np.clip(amount, 0, 1)[:, None]


def paint_eye(P):
    x, _, z = P.T
    upper, bottom = eye_edges(x)
    edge = np.minimum(upper-z, z-bottom)
    c = mix(COL['white'], 'pearl', ss(.042, .012, edge) * .62)
    c = mix(c, 'rim', .43 * ss(.014, -.012, edge))

    # 濃い琥珀色の上半分。上まぶたのすぐ下には細い影を残す。
    r = np.hypot(x, z-1.379)
    iris = mix(COL['iris'], 'amber', .20 * ss(.18, .03, np.abs(x+.030)))
    iris = mix(iris, 'pupil', .87 * ss(.045, .031, upper-z))

    # 瞳を囲む金色の三日月。外側に細い縁、内側にもう一段暗い映り込み。
    band = np.hypot((x-.025)/.293, (z-1.403)/.188)
    lower = ss(1.425, 1.32, z)
    iris = mix(iris, 'amber', .95 * lower)
    iris = mix(iris, 'yellow', ss(1.00, 1.04, band) * ss(1.39, 1.364, z))
    iris = mix(iris, 'amber', ss(.306, .314, r) * lower)
    iris = mix(iris, 'yellow', .68 * ss(.327, .296, r) * ss(.046, .012, np.abs(band-1.015)) * lower)
    shadow = np.hypot((x+.174+.36*(z-1.295))/.059, (z-1.421)/.145)
    iris = mix(iris, 'iris', .87 * ss(1.03, .93, shadow))
    gleam = np.hypot((x-.116)/.145, (z-1.39-.19*(x-.116))/.050)
    iris = mix(iris, 'amber', .86 * ss(1.04, .93, gleam))
    glint = np.hypot((x+.164)/.032, (z-1.359+.7*(x+.164))/.015)
    iris = mix(iris, 'yellow', .76 * ss(1.10, .81, glint))
    reflected = np.hypot((x-.147)/.122, (z-1.389-.14*(x-.147))/.101)
    iris = mix(iris, 'iris', .58 * ss(1.03, .93, reflected) * ss(1.416, 1.345, z-.30*x))
    rim = ss(.011, .002, np.abs(r-.307)) * ss(1.233, 1.126, z)
    iris = mix(iris, 'glint', .60 * rim)
    iris = mix(iris, 'ink', ss(.333, .341, r))
    c = mix(c, iris, ss(.345, .339, r))

    pupil = np.hypot(x, z-1.403)
    c = mix(c, 'ink', ss(.135, .130, pupil))
    c = mix(c, 'pupil', ss(.129, .124, pupil))
    # 瞳に接する側だけ細く、反対側をふっくらと丸める。
    dx, dz = x+.157, z-1.566
    t = (dx-dz)/.111
    shine = np.hypot((dx+dz)/(.081-.040*np.clip(t, -.26, 1)), t)
    c = mix(c, 'ink', .81 * ss(1.15, 1.04, shine))
    return mix(c, 'white', ss(1.05, .94, shine))


def paint_back(x, z):
    # 右上から回る大きな光と、床からの弱い照り返し。
    h = z - 1.342
    light = h - .54*x + .19*x*x
    c = mix(COL['ochre'], 'back', ss(-.42, .05, light))
    c = mix(c, 'skin', .77 * ss(-.10, .19, light))
    c = mix(c, 'lemon', ss(.06, .46, h-.28*x))
    sweep = ss(-.09, .07, -.83*x+h*.52-.076) * ss(-.52, -.14, h)
    c = mix(c, 'skin', .73 * sweep)
    # 斜めに割れる緩い色の段。側面へ向かって幅を広げる。
    facet = h - .49*x + .23*x*x
    c = mix(c, 'lemon', .36 * ss(.09, .13, facet) * ss(.39, .16, h))
    c = mix(c, 'back', .33 * ss(.065, .038, facet) * ss(-.25, -.14, facet))
    c = mix(c, 'ochre', .47 * ss(-.20, -.26, h-.44*x+.18*x*x))
    c = mix(c, 'back', .52 * ss(.03, -.02, h-.63*x) * ss(-.135, -.08, h-.16*x))
    c = mix(c, 'skin', .39 * ss(.08, .125, -x+.58*h) * ss(-.46, -.29, h) * ss(.00, -.05, h))
    rim = ss(.45, .68, np.hypot(x, h)) * ss(-.66, -.44, h)
    c = mix(c, 'honey', .39 * rim * ss(.34, -.13, h))
    c = mix(c, 'back', .61 * ss(.044, .011, np.abs(h+.644-.65*x*x)) * ss(.48, .17, np.abs(x)))

    # 頭頂の反射を、丸みに沿って幅の違う面に分ける。
    top = .357 + .25*x - 1.42*x*x
    panel = np.minimum(top-h, h-.018-.12*x*x)
    panel = np.minimum(panel, .16+.78*h-np.abs(x+.111))
    c = mix(c, 'lemon', .65 * ss(-.14, -.05, panel))
    c = mix(c, 'light', .46 * ss(-.011, .013, panel))
    inner = np.hypot((x+.215)/.192, (h-.259-.42*(x+.215))/.108)
    c = mix(c, 'light', .52 * ss(1.09, .92, inner) * ss(-.006, .013, panel))
    arc = np.hypot((x-.016)/.142, (h-.407+1.15*x*x)/.013)
    glint = np.hypot((x-.33)/.065, (h-.465+.56*(x-.33))/.034)
    c = mix(c, 'light', .73 * ss(1.33, .71, np.minimum(arc, glint)))
    c = mix(c, 'light', .55 * ss(1.88, 1.97, z))
    # 中央の反射の切れ目。背中の球面から浮かないように下へ薄く溶かす。
    lens = (np.abs(x-.019)/.205)**1.56 + (np.abs(h+.11*x)/.084)**1.56
    tint = mix(COL['ochre'], 'olive', ss(-.156, .038, h-.25*x))
    return mix(c, tint, ss(1.17, .89, lens))


def paint_leg(x, y, z, ny):
    # 足先のくびれ、丸い底とその照り返し。
    leg = mix(COL['skin'], 'gold', .73*ss(.38, .54, z+.17*x))
    leg = mix(leg, 'gold', .82*ss(-.70, -.24, ny))
    leg = mix(leg, 'gold', .64*ss(.393, .412, z+.30*x))
    leg = mix(leg, 'shade', .47*ss(-.48, -.11, ny)*ss(.22, .27, z))
    leg = mix(leg, 'shade', .65*ss(.49, .56, z-.62*x*x))
    leg = mix(leg, 'light', .43*ss(.022, .007, np.abs(z-.218+.74*x*x)))
    leg = mix(leg, 'shade', .77*ss(.111, .096, z-1.35*x*x))
    leg = mix(leg, 'shade', .86*ss(.012, .003, np.abs(z-.241+.57*x*x)))
    heel = mix(COL['back'], 'skin', .49*ss(1.08, .68, np.hypot((x+.025)/.133, (z-.34)/.106)))
    heel = mix(heel, 'ochre', .87*ss(.42, .56, z))
    heel = mix(heel, 'skin', .57*ss(1.08, .76, np.hypot(x/.126, (z-.18)/.060)))
    heel = mix(heel, 'ochre', .42*ss(.133, .095, z-.99*x*x))
    return mix(leg, heel, ss(-.02, .13, y))


def paint_body(P, N):
    x, y, z = P.T
    light = z - .54*x
    c = mix(COL['honey'], 'skin', ss(.65, 1.44, light))
    c = mix(c, 'lemon', ss(1.14, 1.43, light))
    c = mix(c, 'skin', .50*ss(1.25, 1.21, light)*ss(1.03, 1.10, light))
    c = mix(c, 'gold', .68*ss(1.12, .80, z-.26*x))
    c = mix(c, 'honey', .52*ss(1.15, 1.09, light)*ss(.90, 1.06, z))
    chin = ss(.793, .735, z-.34*y+.12*x*x)
    c = mix(c, 'shade', .92*np.maximum(chin, ss(-.87, -.94, N[:, 2])))
    c = mix(c, 'light', .74*ss(-.225, -.148, y)*ss(1.42, 1.94, z))
    c = mix(c, paint_back(x, z), ss(-.035, .36, y) * ss(.47, .61, z))

    leg = paint_leg(x, y, z, N[:, 1])
    c = mix(c, leg, ss(.59, .528, z) * ss(.275, .211, np.hypot(x, y)))

    # 上まぶたの小さな折れ目と額の照り。
    face = ss(-.14, -.32, y)
    fold = np.hypot(x/.154, (z-1.756+.83*x*x)/.009)
    c = mix(c, 'honey', ss(1.22, .73, fold)*face)
    gleam_width = .030 + .012*np.clip((x-.335)/.066, -1, 1)
    shine = np.hypot((x-.335)/.066, (z-1.781+.56*(x-.335))/gleam_width)
    c = mix(c, 'light', ss(3.24, 2.30, shine)*face*.32)
    c = mix(c, 'white', ss(1.07, .90, shine)*face)

    cheek = np.hypot((y+.38)/.145, (z-1.224-.21*(y+.38))/.071)
    c = mix(c, 'lemon', .66 * ss(1.20, .76, cheek))
    mouth = smile(x, z, np.sqrt(x*x + y*y + (z-Z)**2))
    c = mix(c, 'lemon', ss(.061, .036, mouth)*face)
    c = mix(c, 'light', .58 * ss(.017, .004, mouth) * face)
    c = mix(c, 'lip', ss(.012, -.002, mouth)*face)
    c = mix(c, 'mouth', ss(.000, -.009, mouth) * ss(.653, .564, np.abs(x))*face)

    # 頬の照りが目尻の内側に回り込まないよう、目の縁は最後に塗る。
    top, bottom = eye_edges(x)
    socket = ss(-.14, -.26, y)
    edge = np.maximum(z-top, bottom-z)
    c = mix(c, 'light', .44*ss(.030, .005, edge)*socket)
    c = mix(c, 'rim', ss(.016, .002, edge)*socket)
    c = mix(c, 'pearl', .96*ss(.003, -.004, edge)*socket)
    return c


def paint(part, P, N, C, noise):
    x, _, z = P.T
    if part == 'body':
        return paint_body(P, N)
    if part == 'eye':
        return paint_eye(P)
    if part == 'lid':
        edge = z-eye_edges(x)[0]
        c = mix(COL['skin'], 'lemon', ss(.04, .35, edge))
        return mix(c, 'shade', .84 * ss(.033, .015, edge))
    if part == 'tongue':
        spot = np.hypot(x/.245, (z-.868)/.066)
        c = mix(C, 'pink', ss(1.05, .94, spot))
        return mix(c, 'mouth', .65*ss(.016, .004, np.abs(x)))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = .83 if part == 'eye' else .52

    def surface(q):
        n = len(q)
        r = np.full(n, rough)
        if part == 'body':
            x, y, z = q.T
            r += .11 * ss(.15, .53, y)
            r -= .18 * ss(.14, .02, np.hypot(x-.33, z-1.78))
            # 口の奥で強いハイライトが舌の輪郭と重ならないようにする。
            mouth = smile(x, z, np.sqrt(x*x + y*y + (z-Z)**2))
            r += .25 * ss(.012, -.008, mouth) * ss(-.14, -.32, y)
        return np.zeros(n), np.ones(n), np.full(n, .5), r
    return surface
