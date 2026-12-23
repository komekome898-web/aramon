"""人喰い女。斜めに流れる紫の髪、白いドレス、深紅の魚尾。"""
from functools import lru_cache

import numpy as np
from scipy.spatial import cKDTree

from aqua import Flow, MOTION, BONE_R as AQUA_R, rgb, sweep_frame, unit
from human import mixer
from sculpt import rot, spline, smoothstep as ss

NAME = 'aqua_ssr'
CRISP = True
EXTRA = {'glow': .56, 'dim': .52, 'bound': 1.55}
SHADE = (.69, .61, .77)
PALETTE = {
    'head': (255, 223, 199), 'hand': (255, 223, 196), 'rim': (63, 18, 39),
    'hair': (31, 9, 72), 'lock': (65, 24, 116), 'silk': (160, 72, 213),
    'shade': (15, 4, 46), 'sleeve': (43, 18, 90), 'lace': (40, 15, 62),
    'white': (255, 252, 249), 'fold': (145, 142, 181), 'belt': (26, 15, 36),
    'tail': (150, 4, 28), 'red': (215, 9, 38), 'wine': (69, 2, 16),
    'fin': (195, 11, 39), 'light': (255, 156, 175)
}
C, mix = mixer(PALETTE)
TEXEL = {'head': 4.4, 'rim': 1.25, 'hair': 1.4, 'bang': 1.3, 'mane': .95,
         'dress': 1.28, 'bodice': 1.28, 'puff': 1.0, 'sleeve': .98,
         'hand': 1.62, 'tail': 1.72, 'fin': 1.27}

for key in ('hand', 'puff', 'sleeve'):
    TEXEL[key+'L'] = TEXEL[key+'R'] = TEXEL.pop(key)

# 頭を傾けても、眼鏡・顔の描線・分け目は同じ座標系で合わせる。
HEAD = np.array([-.127, -.202, 1.799])
TILT = rot(-6, -14, 10)


def world(p):
    return np.asarray(p) @ TILT.T + HEAD


def local(p):
    return (p - HEAD) @ TILT


# 片手は口元へ、もう一方はドレスに沿って下へ。mermaid の待機姿勢の
# 上腕の開きと肘の曲げを戻して、左右の異なる肩と肘を支点にする。
SHOULDERS = {1: np.array([.104, -.105, 1.571]), -1: np.array([-.228, -.096, 1.486])}
ELBOWS = {1: np.array([.207, -.215, 1.336]), -1: np.array([-.199, -.206, 1.228])}
WRISTS = {1: np.array([.038, -.369, 1.510]), -1: np.array([-.138, -.245, 1.046])}


def rest_arm(side, p, lower=False):
    s, e = SHOULDERS[side], ELBOWS[side]
    if lower and side < 0:
        p = (p - e) @ rot(-24, 0, 0) + e
    return (p - s) @ rot(0, -11 * side, 0) + s


BONES = {
    'hips': (None, (.081, .056, 1.04), (.070, .046, 1.145)),
    'spine': ('hips', (.070, .046, 1.145), (.002, -.020, 1.315)),
    'chest': ('spine', (.002, -.020, 1.315), (-.075, -.105, 1.545)),
    'neck': ('chest', (-.075, -.121, 1.558), (-.099, -.163, 1.692)),
    'head': ('neck', (-.099, -.163, 1.692), tuple(HEAD + [0, 0, .115])),
    # 泳ぎで上体が前に倒れても毛先を頭上へ突き上げない。
    'hair1': ('head', (-.110, -.088, 1.715), (-.127, .152, 1.381)),
    'hair2': ('hair1', (-.127, .152, 1.381), (-.034, .395, 1.05)),
    'tail1': ('hips', (.083, .052, 1.034), (.068, .029, .750)),
    'tail2': ('tail1', (.068, .029, .750), (.031, -.092, .499)),
    'tail3': ('tail2', (.031, -.092, .499), (-.033, -.158, .305)),
    'tail4': ('tail3', (-.033, -.158, .305), (.044, -.140, .125))
}
# build は L の反対側を補うので、右の支点だけ明示して上書きする。
for side, tag in [(1, 'L'), (-1, 'R')]:
    shoulder = SHOULDERS[side]
    elbow = rest_arm(side, ELBOWS[side])
    wrist = rest_arm(side, WRISTS[side], True)
    tip = rest_arm(side, WRISTS[side] + [-.055*side, 0, .147*side], True)
    BONES['clav'+tag] = ('chest', (-.067 + .038*side, -.105, 1.54), tuple(shoulder))
    BONES['arm'+tag] = ('clav'+tag, tuple(shoulder), tuple(elbow))
    BONES['fore'+tag] = ('arm'+tag, tuple(elbow), tuple(wrist))
    BONES['hand'+tag] = ('fore'+tag, tuple(wrist), tuple(tip))

# 元の人魚と同じジョイント順で出力する。
BONES = {name: BONES[name] for name in (
    'hips', 'spine', 'chest', 'neck', 'head', 'clavL', 'clavR', 'armL', 'armR',
    'foreL', 'foreR', 'handL', 'handR', 'hair1', 'hair2', 'tail1', 'tail2', 'tail3', 'tail4'
)}
BONE_R = {**AQUA_R, 'head': .15, 'neck': .073, 'hair1': .160, 'hair2': .185,
          'tail1': .183, 'tail2': .148, 'tail3': .102, 'tail4': .081}


def circular(n):
    a = np.arange(n) * (2*np.pi/n)
    return np.cos(a), np.sin(a)


def bell(x, w):
    return np.exp(-(x/w)**2)


def portrait():
    # 細い顎とふっくらした頬。眼の高さでは正面を少し平らにし、鼻筋と唇を出す。
    head = Flow('head', 504, ['head'])
    z, w, d, y0 = spline([
        (.138, .006, .006, .002), (.105, .088, .095, .003),
        (.046, .112, .122, .000), (-.024, .111, .123, -.008),
        (-.068, .102, .110, -.019), (-.095, .083, .089, -.035),
        (-.118, .060, .067, -.051), (-.139, .030, .039, -.071),
        (-.149, .003, .006, -.086)
    ], 20).T[:, :, None]
    ca, sa = circular(240)
    x = w * ca
    f = ss(-.03, -.79, sa)
    nose = (.016*bell(z+.064, .014) + .006*bell(z+.044, .024)) * bell(x, .010)
    y = y0 + d*sa - f*(nose + .004*bell(z+.097, .012)*bell(x, .032)
                         + .018*ca**2*bell(z+.030, .082))
    head.sections.append(world(np.stack([x, y, z+0*x], axis=2)))

    rim = Flow('rim', 432, ['head'])
    for sign in (-1, 1):
        t = np.linspace(0, 2*np.pi, 57)
        u, v = np.cos(t), np.sin(t)
        x = .049 + .045*np.sign(u)*abs(u)**.82
        z = -.030 + .024*np.sign(v)*abs(v)**.83 + .092*(x-.049)
        y = -.147 + x*x*3.86
        center = np.c_[sign*x, y, z]
        a, b = sweep_frame(center, [0, 1, 0])
        radius = (.00275+.00061*v)[:, None]
        rim.ellipse(center, a*radius, b*radius, 10)
        rim.tube([(sign*.093, -.114, -.024, .0035, .0037),
                  (sign*.113, -.075, -.020, .0032, .0035),
                  (sign*.114, .004, -.014, .002, .002)], back=(1, 0, 0), sides=10)
    rim.tube([(-.0065, -.146, -.028, .003, .003), (0, -.149, -.025, .003, .003),
              (.0065, -.146, -.028, .003, .003)], sides=10)
    rim.sections = [world(r) for r in rim.sections]
    return head, rim


def crown():
    # 顔の前は生え際で、横と後ろは耳より下まで伸ばした帽体。
    cap = Flow('hair', 326, ['head'])
    c, s = circular(120)
    polar = np.linspace(.025, 1, 62)[:, None] * (2.46 - 1.28*ss(-.22, -.82, s))
    swell = 1 + (.012*np.cos(12*np.arctan2(s, c)+polar)*np.sin(polar))
    r = np.sin(polar)*swell + .27*ss(1.5, 2.46, polar)
    cap.sections.append(world(np.stack([.134*r*c, .009+.147*r*s,
                                        .026+.157*np.cos(polar)], 2)))
    bang = Flow('bang', 590, ['head'])
    # 斜めの大きな前髪と分け目の細い房。頭に沿わせて端を払う。
    for rows, back in [
        ([(-.079,-.029,.146,.014,.008),(-.067,-.086,.126,.039,.016),
          (-.032,-.128,.083,.046,.018),(.012,-.142,.049,.033,.014),
          (.055,-.143,.017,.016,.009),(.084,-.114,.003,.001,.001)], (.2,-1,.4)),
        ([(-.068,-.035,.151,.010,.006),(-.023,-.092,.146,.035,.013),
          (.026,-.123,.101,.042,.016),(.064,-.122,.057,.031,.018),
          (.093,-.099,.018,.002,.002)], (.37,-1,.6)),
        ([(-.065,-.12,.096,.012,.006),(-.039,-.136,.062,.018,.010),
          (.004,-.148,.020,.009,.005),(.023,-.146,.001,.001,.001)], (0,-1,0)),
        ([(-.079,-.047,.13,.024,.017),(-.100,-.091,.075,.035,.017),
          (-.106,-.096,.006,.027,.017),(-.098,-.089,-.084,.016,.012),
          (-.077,-.080,-.134,.001,.001)], (-.75,-1,0)),
        ([(.058,-.07,.129,.020,.014),(.096,-.089,.071,.031,.019),
          (.108,-.079,-.005,.031,.02),(.107,-.060,-.103,.016,.011),
          (.085,-.067,-.162,.002,.002)], (.83,-1,0))
    ]:
        bang.tube(rows, back, n=11)
    bang.sections = [world(r) for r in bang.sections]
    return cap, bang


# 後頭部から腰へうねる髪。背中を覆う面に、長さの違う房を重ねる。
FALL = [
    (-.158, -.172, 1.921, .041, .024), (-.140, -.141, 1.814, .110, .074),
    (-.137, -.081, 1.691, .143, .078), (-.151, -.011, 1.552, .154, .071),
    (-.192, .076, 1.435, .176, .073), (-.243, .151, 1.302, .185, .075),
    (-.265, .208, 1.181, .149, .065), (-.254, .252, 1.096, .092, .041),
    (-.208, .272, 1.002, .024, .011), (-.168, .290, .988, .002, .002)
]


def long_hair():
    m = Flow('mane', 1750, ['head', 'hair1', 'hair2'])
    m.tube(FALL, sides=64)
    for rows, slant in [
        ([(-.229,-.193,1.843,.028,.019),(-.257,-.164,1.717,.047,.039),
          (-.289,-.030,1.544,.040,.029),(-.355,.052,1.382,.065,.035),
          (-.459,.112,1.244,.053,.032),(-.452,.152,1.147,.034,.017),
          (-.396,.221,1.006,.002,.001)], -.63),
        ([(-.032,-.179,1.849,.035,.019),(-.007,-.137,1.708,.048,.037),
          (-.010,-.038,1.568,.058,.047),(-.038,.086,1.412,.056,.041),
          (-.087,.181,1.265,.048,.035),(-.119,.252,1.144,.034,.020),
          (-.073,.285,1.032,.002,.001)], .69),
        ([(-.048,-.107,1.875,.026,.018),(-.056,-.042,1.727,.056,.024),
          (-.080,.041,1.564,.056,.034),(-.171,.149,1.419,.068,.034),
          (-.282,.227,1.280,.049,.032),(-.314,.273,1.157,.037,.018),
          (-.279,.310,1.031,.016,.010),(-.231,.324,.988,.001,.001)], .36),
        ([(-.156,-.100,1.847,.041,.019),(-.180,.001,1.652,.063,.025),
          (-.230,.095,1.478,.070,.034),(-.343,.170,1.327,.059,.029),
          (-.384,.247,1.181,.038,.022),(-.342,.296,1.062,.019,.009),
          (-.294,.309,1.027,.001,.001)], -.33),
        ([(-.055,.044,1.534,.029,.023),(-.125,.165,1.363,.055,.032),
          (-.184,.253,1.229,.046,.028),(-.192,.305,1.095,.027,.013),
          (-.151,.323,1.026,.001,.001)], .24),
        ([(-.211,-.150,1.737,.014,.013),(-.301,-.035,1.522,.022,.012),
          (-.439,.076,1.326,.018,.010),(-.516,.130,1.212,.009,.007),
          (-.480,.166,1.128,.005,.004),(-.435,.192,1.072,.001,.001)], -.25),
        ([(-.013,-.082,1.669,.012,.010),(.018,.018,1.516,.015,.010),
          (.013,.114,1.395,.014,.008),(-.042,.212,1.244,.006,.005),
          (-.047,.258,1.170,.001,.001)], .48),
        ([(-.286,.006,1.486,.024,.017),(-.347,.044,1.291,.045,.025),
          (-.355,.086,1.146,.031,.020),(-.316,.174,1.045,.008,.005),
          (-.277,.242,1.024,.001,.001)], -.22)
    ]:
        m.tube(rows, (slant, 1, 0), n=10, sides=26)
    # 毛先は背中側へ抜けてから外へ返す。外の数本だけ大きくほどく。
    for i, lock in enumerate(m.sections):
        x, y, z = lock.transpose(2, 0, 1)
        fall = ss(1.76, 1.10, z)
        edge = ss(1.37, 1.005, z)
        x += .016*ss(1.40,1.8,z) + fall*(.073+.168*ss(.03,.27,y)) + edge*[.037,-.061,.080,.050,-.058,.121,-.11,.12,-.017][i]
        y += fall*(.109+.076*ss(.01,.20,y)) + .045*bell(z-1.535,.127)
        # 後頭部では中の束を包み、下にいくほど独立してほどける。
        if i in (3,4,5):
            y -= .051*ss(1.124,1.33,z)
        if i == 0:
            y += .014*ss(1.117,1.35,z) + .005*bell(z-1.699,.127)*np.sin(76*x+21*z)
        if i in (1, 6, 8):
            x -= .045*fall
        z -= edge*[.0,.016,-.038,.021,-.036,.028,.005,-.02,.006][i]
    # 肩の外へ抜ける細い束は風を受けて大きく回り込む。
    m.tube([(-.222,-.167,1.787,.014,.009),(-.280,-.064,1.589,.022,.012),
            (-.373,.018,1.438,.027,.016),(-.461,.082,1.315,.024,.016),
            (-.472,.162,1.177,.015,.009),(-.403,.220,1.081,.010,.007),
            (-.315,.268,1.050,.001,.001)], (-.5,1,0), sides=20)
    m.tube([(-.206,-.102,1.688,.015,.009),(-.280,.031,1.521,.033,.019),
            (-.354,.107,1.352,.062,.028),(-.395,.176,1.229,.056,.026),
            (-.354,.242,1.093,.030,.017),(-.246,.315,.995,.002,.002)],
           (-.4,1,0), sides=26)
    m.tube([(-.285,-.036,1.557,.010,.007),(-.348,.066,1.447,.013,.009),
            (-.421,.103,1.324,.016,.009),(-.417,.183,1.170,.013,.007),
            (-.361,.244,1.062,.008,.005),(-.302,.294,.999,.001,.001)],
           (-.34,1,0), sides=18)
    tendril = Flow('side', 245, ['head', 'chest', 'neck'])
    tendril.tube([(-.241,-.252,1.848,.027,.012),(-.235,-.262,1.738,.033,.021),
                  (-.203,-.247,1.592,.028,.017),(-.183,-.267,1.451,.024,.014),
                  (-.189,-.263,1.325,.011,.008),(-.211,-.254,1.243,.001,.001)],
                 (-.5,-1,0))
    tendril.tube([(-.025,-.249,1.820,.029,.021),(-.008,-.243,1.706,.031,.018),
                  (-.002,-.235,1.603,.021,.015),(-.021,-.259,1.499,.003,.002)],
                 (.66,-1,0))
    for section in tendril.sections:
        section[:, :, 0] += .027*ss(1.49,1.80,section[:, :, 2])
    return m, tendril


# 胴から裾にかけての中心線、左右と前後の半径、帯の傾き。
SKIRT = [
    (1.359, -.014, -.051, .124, .111, .25),
    (1.305,  .009, -.014, .148, .135, .24),
    (1.249,  .041,  .021, .194, .160, .20),
    (1.174,  .069,  .057, .232, .184, .12),
    (1.077,  .087,  .070, .251, .190, .05),
    ( .954,  .090,  .064, .234, .185, .03),
    ( .854,  .062,  .045, .216, .185, .05),
    ( .761,  .027,  .009, .229, .189, .03),
    ( .676, -.008, -.015, .282, .218, .01),
    ( .600, -.022, -.030, .311, .248, -.065)
]


def folds(x, y, z):
    """腰で寄った布が裾にかけて解ける。各襞の頂点とその下の影を同時に求める。"""
    high = ss(.76, 1.17, z)
    yc = -.017 + .080*high
    front = ss(.046, -.046, y-yc)
    u = (x-.023)*(2*front-1)
    ridge, dark, light = 0., 0., 0.
    for bottom, center, curve, width, power, length in [
            (1.206,  .011, 5.9, .025, .56, .120),
            (1.127, -.002, 4.2, .043, .83, .167),
            (1.048, -.035, 3.0, .031, .60, .137),
            ( .950, -.066, 2.7, .057, .90, .215),
            ( .879, -.119, 2.2, .031, .67, .152),
            ( .762, -.179, 1.9, .050, 1.0, .210),
            ( .635, -.256, 1.5, .055, .97, .268),
            ( .495, -.300, 1.15, .041, .74, .203)]:
        t = u-center
        slope = 2*curve*t
        d = (z-bottom-curve*t*t + .013*np.sin(15*t+8*bottom)) / np.sqrt(1+slope*slope)
        k = power*ss(length*1.43,.014,abs(t-.55*(1.12-bottom)))*ss(-.2,-.111,t)
        k *= ss(.003,.102,abs(y-yc))*ss(1.332,1.234,z)
        valley = bell(d-.005,width*.28)
        crest = bell(d+width*.52,width*.58)
        ridge += (.008*crest-.005*valley)*k
        dark += (.94*valley+.52*bell(d-width*.62,width*.66))*k
        light += crest*k
    return ridge, dark, light


def hem_wave(a):
    return .76*np.cos(6*a+.36) + .31*np.sin(4*a+.85) + .15*np.cos(9*a-.4)


def gown():
    skirt = Flow('dress', 1462, ['hips', 'spine', 'tail1', 'tail2'])
    z, x0, y0, rx, ry, slope = spline(SKIRT, 10).T[:, :, None]
    c, s = circular(154)
    a = np.arctan2(s, c)
    bottom = ss(.944, .601, z)
    theta = a+1.47*(z-.6)
    pleat = hem_wave(theta)
    z = z + slope*rx*c + bottom*(.015*np.sin(3*a+.75)-.022*np.cos(6*a)+.021*s-.016*c)
    ridge, _, _ = folds(x0+rx*c, y0+ry*s, z)
    r = (ridge + (.049-.015*c)*bottom*pleat + .004*np.cos(13*a+z*7)*bell(z-1.218,.074))
    panel = np.stack([x0+(rx+r)*c, y0+(ry+r)*s, z], 2)
    # 裾の端を丸めて内側へ戻す。表と同じ波の山谷を通る裏布。
    lip = panel[-1]
    direction = np.stack([c, s, 0*c], 1)
    lining = [lip - direction*.009 + [0,0,.001],
              lip - direction*.020 + [0,0,.014]]
    for k in (-4, -7, -10, -13, -16):
        lining.append(panel[k] - direction*.034 + [0, 0, .010])
    skirt.sections.append(np.concatenate([panel, np.array(lining)]))

    top = Flow('bodice', 524, ['spine', 'chest', 'neck'])
    z, x0, y0, rx, ry, slope = spline([
        (1.746,-.107,-.175,.045,.036,.19), (1.672,-.098,-.166,.055,.052,.24),
        (1.614,-.088,-.144,.067,.072,.24), (1.583,-.076,-.123,.126,.093,.24),
        (1.555,-.065,-.107,.180,.105,.24), (1.497,-.054,-.100,.178,.133,.24),
        (1.438,-.040,-.090,.169,.143,.25), (1.372,-.018,-.055,.152,.133,.25),
        (1.315, .006,-.016,.155,.137,.24), (1.282, .020,-.001,.145,.130,.24)
    ], 10).T[:, :, None]
    c, s = circular(120)
    x = x0 + rx*c
    z = z + (x-x0)*slope
    h = z - slope*x - 1.437 - 2.7*(x+.05)**2
    y = y0 + s*(ry + .006*bell(h, .011)+.004*bell(h+.032, .014))
    top.sections.append(np.stack([x, y, z], 2))

    belt = Flow('belt', 136, ['spine', 'hips', 'chest'])
    c, s = circular(72)
    dz, r = np.array([(.022, .94), (.019, 1), (.014, 1.022),
                      (-.013, 1.022), (-.018, 1.), (-.020, .94)]).T[:, :, None]
    x = .007 - dz*.50 + .170*c*r
    y = -.018 - dz*.57 + .156*s*r
    belt.sections.append(np.stack([x, y, 1.311+.24*x+dz], 2))
    return top, belt, skirt


# 手の甲と指。指は同じ長さ・同じ開きにせず、口元では二本を曲げる。
FINGERS = {
    1: [
        [(-.026,-.366,1.557),(-.048,-.369,1.578),(-.070,-.373,1.610)],
        [(-.049,-.380,1.599),(-.081,-.380,1.625),(-.112,-.371,1.643)],
        [(-.041,-.388,1.622),(-.053,-.387,1.672),(-.074,-.359,1.702)],
        [(-.019,-.383,1.625),(-.022,-.381,1.675),(-.030,-.355,1.731)],
        [(.001,-.366,1.608),(-.014,-.356,1.645),(-.028,-.347,1.668)]
    ],
    -1: [
        [(-.123,-.247,1.014),(-.088,-.248,.967),(-.078,-.253,.924)],
        [(-.110,-.266,.987),(-.086,-.270,.931),(-.085,-.278,.871)],
        [(-.129,-.274,.973),(-.124,-.278,.907),(-.130,-.272,.850)],
        [(-.150,-.266,.972),(-.154,-.266,.911),(-.151,-.260,.879)],
        [(-.168,-.247,.978),(-.178,-.251,.939),(-.178,-.249,.903)]
    ]
}


def arm(side):
    sh, el, wr = SHOULDERS[side], ELBOWS[side], WRISTS[side]
    axis = unit(el - sh)
    puff = Flow('puff', 226, ['arm'])
    # 小さなパフスリーブ。肩のギャザーと、袖口で重なる二段の折り返し。
    t, r = spline([(-.063,.003),(-.052,.042),(-.014,.069),(.027,.077),
                   (.068,.074),(.092,.067),(.105,.068),(.112,.060),
                   (.121,.065),(.131,.061),(.141,.061),(.144,.046)], 6).T
    mid = sh + axis*t[:, None]
    a, b = sweep_frame(mid, (0, 1, 0))
    u, v = circular(64)
    wrinkle = np.cos(9*np.arctan2(v, u)+t[:, None]*5)
    r = r[:, None]*(1+.055*wrinkle)
    puff.sections.append(mid[:, None] + r[..., None] *
                         (u[:, None]*a[:, None] + v[:, None]*b[:, None]))
    upper = Flow('sleeve', 100, ['arm'])
    upper.tube([(*(sh+axis*t), r, r) for t, r in
                [(.07,.047),(.128,.047),(.188,.042),
                 (np.linalg.norm(el-sh)-.011,.037),
                 (np.linalg.norm(el-sh)+.017,.032),
                 (np.linalg.norm(el-sh)+.039,.003)]])
    fore = Flow('sleeve', 135, ['fore'])
    d = unit(wr - el)
    fore.tube([(*(el*(1-t)+wr*t), r, r*.96) for t, r in
               [(-.128,.003),(-.067,.032),(.056,.042),(.32,.050),
                (.53,.046),(.84,.034),(.92,.035),(.98,.032),(1.02,.023)]])
    hand = Flow('hand', 350, ['hand'])
    if side == 1:
        hand.tube([(*(wr-.028*d),.023,.020), (*wr,.031,.021),
                   (-.001,-.376,1.557,.041,.024),(-.023,-.375,1.593,.041,.021),
                   (-.031,-.374,1.616,.033,.017),(-.031,-.372,1.627,.010,.008)])
    else:
        hand.tube([(*(wr-.028*d),.023,.019), (*wr,.031,.022),
                   (-.132,-.254,1.013,.039,.025),(-.131,-.256,.979,.039,.022),
                   (-.132,-.260,.962,.029,.012),(-.132,-.260,.955,.004,.003)])
    for j, (p, q, s) in enumerate(FINGERS[side]):
        p, q, s = map(np.array, (p, q, s))
        r = [.014, .011, .012, .0115, .0096][j]
        hand.tube([(*(p-(q-p)*.26), r*.9, r*.8), (*p, r, r),
                   (*q, r*.82, r*.81), (*(.76*s+.24*q), r*.63, r*.64),
                   (*s, .002, .002)], sides=14, n=6)

    for p in [puff, upper, fore, hand]:
        p.name += "L" if side == 1 else "R"
        lower = p in (fore, hand)
        # 口元の左手は既に肘を深く曲げた形。咆哮時の二重の折れを避けるため
        # 手首まで同じ角度を保って肩から動かす。技を出す右腕は肘でも曲げる。
        if lower and side > 0:
            p.bones = ['arm']
        p.sections = [rest_arm(side, r, lower)*[side, 1, 1] for r in p.sections]
        if side == -1:
            p.only = 'R'
            p.sections = [r[:, ::-1] for r in p.sections]
    return puff, upper, fore, hand


TAIL = [
    (.057, .004, .859, .080, .066), (.055,-.027, .764, .101, .081),
    (.046,-.045, .654, .131, .086), (.039,-.072, .551, .138, .096),
    (-.002,-.111,.455, .113, .094), (-.041,-.145,.365, .079, .071),
    (-.034,-.155,.294, .064, .057), (-.006,-.152,.242, .056, .045),
    (.018,-.151, .194, .050, .035), (.028,-.145,.161, .011, .012)
]
FINS = [
    [(-.036,-.164,.304,.039,.025),(.012,-.142,.244,.052,.031),
     (.126,-.091,.210,.067,.026),(.254,-.060,.178,.054,.021),
     (.355,-.018,.136,.020,.009),(.410,.028,.081,.002,.001)],
    [(-.018,-.166,.281,.037,.028),(.013,-.161,.211,.055,.030),
     (.082,-.177,.148,.051,.024),(.149,-.204,.114,.028,.011),
     (.189,-.230,.104,.002,.001)],
    [(.001,-.165,.249,.039,.025),(.018,-.202,.174,.056,.026),
     (.018,-.242,.095,.072,.024),(-.033,-.260,.034,.046,.019),
     (-.080,-.261,.009,.005,.003)],
    [(-.025,-.146,.273,.044,.024),(-.021,-.115,.178,.050,.028),
     (-.091,-.064,.108,.058,.022),(-.171,-.044,.060,.040,.018),
     (-.230,-.002,.010,.004,.002)]
]


def fish():
    tail = Flow('tail', 535, ['tail1', 'tail2', 'tail3', 'tail4', 'hips'])
    tail.tube(TAIL, n=14, sides=96)
    fin = Flow('fin', 534, ['tail4'])
    for rows in FINS:
        path = spline(rows, 12)
        mid = path[:, :3]
        w, h = sweep_frame(mid, (0, 1, 0))
        a, b = circular(42)
        # 扇状のひれの中の放射状のひだと、少しめくれた外縁。
        fan = (.19*np.sin(8*a)+.55*a*a)[None, :, None]
        fin.sections.append(mid[:, None] + (path[:, 3:4]*w)[:, None]*a[:, None]
                            + (path[:, 4:5]*h)[:, None]*(b[:, None]+fan))
    return tail, fin


def parts():
    return [*portrait(), *crown(), *long_hair(), *gown(), *arm(1), *arm(-1), *fish()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def face(P):
    sx, y, z = local(P).T
    x = np.abs(sx)
    front = ss(-.034, -.096, y)
    skin = mix(C['head'], rgb(179, 104, 106),
               .44*ss(.066, .116, x) + .51*ss(-.012, .072, z) + .28*ss(-.096, -.15, z))
    color = mix(skin, rgb(252, 118, 114), .30*bell(x-.072, .027)*bell(z+.058, .023))
    ink = rgb(37, 11, 33)
    # 上瞼が虹彩にかかる細い目。睫毛の先だけ跳ね上げる。
    u = (x-.049)/.034
    t = z+.026 - .0038*u
    lid = .011-.008*u**2-.0018*u**4
    low = -.011+.010*u**2
    mask = ss(lid+.0015, lid-.001, t) * ss(low-.0013, low+.001, t)
    eye = mix(rgb(255, 232, 219), rgb(162, 102, 126), ss(-.006, .010, t))
    a = (x-.047)/.020
    b = (z+.0255)/.019
    ir = np.hypot(a, b)
    iris = mix(rgb(114, 0, 23), rgb(255, 30, 51), ss(.32, -.54, b))
    iris = mix(iris, ink, .91*ss(.78, 1., ir) + .90*ss(.39,.24,np.hypot(a, b*.59)))
    iris = mix(iris, rgb(255, 125, 130), .86*bell(ir-.55, .13)*ss(.1,-.48,b))
    pupil = np.hypot(a*np.sign(sx)+.38, b-.17)
    iris = mix(iris, rgb(255, 250, 244), ss(.20, .10, pupil) +
               .64*ss(.17,.045,np.hypot(a*np.sign(sx)-.47,b+.34)))
    eye = mix(eye, iris, ss(1.04,.95,ir))
    color = mix(color, eye, mask)
    thick = .0032+.0026*ss(-.68,.58,u)
    line = ss(thick+.0012, thick-.0008, abs(t-lid))*ss(-1.1,-.74,u)*ss(1.06,.79,u)
    wing = ss(.012,.002,abs(t-.007-.009*(u-.70)))*ss(.57,.96,u)*ss(1.39,.95,u)
    color = mix(color, ink, line+wing+.63*bell(t-low,.0019)*ss(-.4,.82,u)*ss(1.15,.76,u))
    color = mix(color, rgb(117, 52, 70),
                .48*bell(t-lid-.009, .0018)*ss(1.08,.42,abs(u)))
    arch = .012-.010*u*u-.003*u
    color = mix(color, rgb(57, 21, 71), ss(.0044,.0011,abs(z-arch))*ss(1.24,.73,abs(u)))
    color = mix(color, rgb(171, 84, 82), .66*bell(x-.006,.004)*bell(z+.068,.0032))
    color = mix(color, rgb(255,245,221), .89*bell(x,.006)*bell(z+.058,.005))
    # 笑みの口角と舌の明るい面。血の跡は頬の片側を顎まで伸ばす。
    u = sx/.035
    top = -.095 + .007*u*u + .002*u
    lower = -.120 + .032*u*u + .002*u
    lip = ss(.0018,-.0018,np.maximum(z-top,lower-z))
    color = mix(color, rgb(195,75,82), .63*bell(z-top,.005)*ss(1.14,.82,abs(u)))
    mouth = mix(rgb(73, 7, 21), rgb(247, 98, 101),
                ss(-.103,-.112,z)*ss(.84,.49,abs(u+.05)))
    mouth = mix(mouth, rgb(255,219,199), .92*bell(z-top+.003,.0019)*ss(.86,.51,abs(u)))
    mouth = mix(mouth, rgb(80, 8, 27), .7*ss(.003,0.,z-lower))
    color = mix(color, mouth, lip)
    color = mix(color, rgb(83,10,26), .94*bell(z-top,.0022)*ss(1.18,.88,abs(u)))
    stain = ss(.008,.002,abs(sx+.052 + .49*(z+.091)+.002*np.sin(390*z))) * ss(-.077,-.092,z)
    stain += bell(sx+.042,.006)*bell(z+.096,.009)
    stain += bell(sx+.019+.36*(z+.126),.0034)*ss(-.106,-.119,z)*ss(-.144,-.132,z)
    stain += bell(z+.087-.33*(sx-.036),.0045)*ss(.066,.046,sx)*ss(.021,.033,sx)
    stain += bell(sx-.057,.0054)*bell(z+.075,.007)
    color = mix(color, rgb(161, 8, 17), stain)
    return mix(skin, color, front)


@lru_cache(maxsize=1)
def mane_map():
    # 各房の断面を横切る位置と根元から毛先への距離。曲がった先まで筋を沿わせる。
    points, uv = [], []
    for j, lock in enumerate(long_hair()[0].sections):
        n, m = lock.shape[:2]
        u = np.broadcast_to(circular(m)[0], (n,m))
        v = np.broadcast_to(np.linspace(0,1,n)[:, None], (n,m))
        points.append(lock.reshape(-1,3))
        uv.append(np.stack([u, v, u*0+j], 2).reshape(-1,3))
    return cKDTree(np.vstack(points)), np.vstack(uv)


def mane_color(P, N):
    tree, uv = mane_map()
    dist, ids = tree.query(P, k=5)
    w = 1/(dist+.0001)
    w *= uv[ids,2] == uv[ids[:,0],2][:,None]
    u, t, j = np.sum(w[:,:,None]*uv[ids],axis=1).T / w.sum(1)
    z = P[:,2]
    v = u+.09*np.sin(4*t+j)
    sheen = (.58*bell(z-1.442+.055*v-.016*np.cos(j*4),.063) +
             .37*bell(z-1.219-.055*v-.031*np.sin(j*3),.048))
    fine = np.sin(v*23+j) + .4*np.sin(v*46+5*t)
    k = .66+.17*np.cos(v*7.3+3*j)+.082*fine+.17*N[:,2]-.39*abs(u)**3-.18*t
    color = mix(rgb(15, 5, 48), rgb(66, 25, 116), k)
    # 後ろ髪の面では何本かを大きい束にまとめ、縁だけに細い反射を引く。
    u0 = 15*u+1.3*np.sin(t*6)+.4*np.cos(6*u-5*t)
    color = mix(color, rgb(16,4,42), .56*ss(.74,.992,np.cos(u0))*(j==0))
    stroke = (.41+.30*np.cos(9*v+j*1.3)+.127*fine)*sheen
    line = bell(v+.72,.074)*ss(.12,.34,t)*ss(.99,.77,t)
    color = mix(color, rgb(145,64,203), stroke + .21*line+.18*ss(.82,.994,np.cos(u0+.88))*(j==0))
    return mix(color, rgb(13,4,36), .51*ss(.86,.994,abs(u)) + .26*ss(.25,-.47,N[:,2]))


def hair_color(part, P, N, noise):
    x, y, z = P.T
    a, b, h = local(P).T
    nx, ny, nz = N.T
    # 毛流れを頭の丸みから下のうねりにつなげる。
    center = -.130 - .084*ss(1.684,1.28,z) + .13*ss(1.38,.998,z)
    u = (x-center)*.875-.21*(y-.18)+.026*np.sin(z*6)
    if part == 'side':
        u = x-.19*(z-1.61)
    if part in ('hair','bang'):
        front = ss(-.034,-.117,b) * ss(-.120,-.053,a)
        u = np.arctan2(a+.062*ss(.05,.182,h), -.014-b)*.106
        u = u*(1-front) + (.64*a+.72*h)*front
    # つむじから後頭部の束へは、境界をまたいでも同じ方向に筋を通す。
    if part in ('hair', 'mane'):
        rear = ss(.01,.070,b) * ss(1.616,1.763,z)
        stream = x+.132 + .29*(z-1.813) + .009*np.sin(16*x+8*z)
        u = u*(1-rear) + stream*rear
        nz = nz*(1-rear) + rear*ss(-.043,.162,h)
    silky = noise(np.c_[u*73, z*2.8, y*3.8])
    fly = .47*np.sin(94*u+1.7*silky) + .26*np.cos(u*167+z*4)+.27*np.sin(362*u)
    v = np.clip(.42 + .35*nz + .18*fly + .40*(silky-.5) - .22*abs(nx)
                + .17*ss(1.26,1.85,z), 0, 1)
    shade = mix(C['shade'], C['lock'], v)
    shade = mix(shade, rgb(9,3,35), .41*ss(1.56,1.04,z)+.29*ss(-.14,-.60,nz))
    seam = ss(.83,.99,np.sin(80*u+silky)) * ss(.83,.97,np.cos(18*u+3.5*z))
    shade = mix(shade, rgb(12, 3, 29), .75*seam)
    # 紫の光の帯。山の位置と強さを房ごとにずらす。
    crown = h - .108 + .35*a*a + .007*fly
    sheen = bell(crown,.032)*ss(.016,.16,h) + .45*bell(crown+.021,.008)
    stroke = (.19+.45*silky+.14*fly)
    long = (.60*bell(z-1.496+.27*(x+.18),.070) +
            .39*bell(z-1.245-.58*(x+.2),.073)) * ss(1.7,1.54,z)
    shine = (sheen + long) * (.27+.44*np.maximum(nz,.0)+stroke) * (.53+.43*fly)
    shade = mix(shade, C['silk'], shine)
    shine = .49*ss(.81,1,np.cos(u*157+z*4))*stroke
    shade = mix(shade, rgb(120,58,171), shine)
    if part == 'mane':
        shade = mix(shade, mane_color(P, N), ss(1.792,1.628,z))
    return shade


def cloth(P, N, part):
    x, y, z = P.T
    nx, ny, nz = N.T
    if part == 'bodice':
        h = z - .24*x - 1.437 - 2.7*(x+.05)**2
        color = mix(C['white'], C['fold'], .56*ss(.025,-.46,nz)+.33*ss(1.466,1.314,z-.24*x))
        color = mix(color, rgb(106, 99, 145),
                    .86*bell(h+.014,.005)+.54*bell(h+.057,.014)+.37*ss(1.415,1.316,z-.24*x))
        # 高襟の不透明なインナー。胸も背も淡い藤色の布を切り替える。
        under = mix(rgb(248, 235, 226), rgb(163,145,178),
                    .7*ss(1.514,1.634,z)+.33*ss(.2,-.35,nz))
        under = mix(under, C['lace'], ss(1.656,1.663,z-.26*x))
        color = mix(color, under, ss(.012,.023,h))
        stitch = np.cos(x*253+5*y)
        band = ss(.002,.008,h)*ss(.036+.002*stitch,.030+.002*stitch,h)
        lace = mix(C['lace'], rgb(74,36,101), .65*bell(h-.024,.004)*ss(-.91,.70,stitch))
        return mix(color, lace, band)
    if part == 'belt':
        buckle = ss(.028,.021,abs(x-.038))*ss(.016,.010,abs(z-1.311-.24*x))*ss(.04,-.12,y)
        weave = bell(z-1.32-.24*x,.004)
        leather = mix(C['belt'], rgb(72,48,73), .38*weave)
        return mix(leather, rgb(133,73,90), buckle)
    _, shadow, light = folds(x, y, z)
    yc = -.017 + .080*ss(.76, 1.17, z)
    az = np.arctan2(y-yc, x+.023-.074*ss(.71,1.09,z))
    lower = ss(.936,.615,z)
    fluted = hem_wave(az+1.47*(z-.6))
    side = 1 - ss(.03,.134,abs(y-yc))
    ripples = np.sin(13*az+z*7) * bell(z-1.234, .079)
    # 側面と裾で広がる山。谷を広くぼかして山の端だけ明るくする。
    run = az + 1.57*(z-.59) + .075*np.sin(7*z+2*az)
    valley = (.55+.45*np.sin(7*run+.66*np.sin(4*run)))**4
    outer = side*.52 + lower*.43
    tone = .23 + .31*ss(.10,-.33,nz) + .52*ss(1.015,1.317,z) + .26*ripples
    tone += .60*valley*outer-.13*ss(.54,.97,np.cos(7*run))*outer
    tone += .24*side*ss(.2,.83, np.cos(5*az+z*7)) + .16*lower - .41*lower*fluted
    tone += .74*shadow - .57*light - .16*ss(-.26,.42,nz)
    color = mix(C['white'], rgb(107,104,149), tone)
    color = mix(color, rgb(255,255,253), .51*ss(.19,.84,light))
    color = mix(color, rgb(80,76,118), .36*ss(.84,1.38,tone))
    inside = ss(.019,-.076,(x+.021)*nx + (y+.037)*ny)*ss(.856,.685,z)
    return mix(color, rgb(103,99,132), inside*.91)


def arm_color(part, P, N):
    side = 1 if part[-1] == 'L' else -1
    sh, el, wr = SHOULDERS[side], ELBOWS[side], WRISTS[side]
    q = (P*[side, 1, 1] - sh) @ rot(0, -11*side, 0).T + sh
    s = (q-sh) @ unit(el-sh)
    if part.startswith('puff'):
        t = s+.004*np.sin(P[:,0]*70+P[:,1]*34)
        band = .85*bell(t-.109,.006) + .77*bell(t-.132,.004) + .60*bell(t-.088,.005)
        axis = unit(el-sh)
        ds = q-sh-s[:,None]*axis
        weave = np.arctan2(ds[:,0], ds[:,1]) + t*.60
        band += .38*bell(t-.115,.050)*ss(.24,.98, np.cos(7*weave))
        return mix(C['white'], rgb(128,127,165), .60*ss(.30,-.68,N[:,2])+band)
    if side < 0:
        q = (q-el) @ rot(-24,0,0).T + el
    if part.startswith('sleeve'):
        t = ((q-el) @ (wr-el))/np.dot(wr-el, wr-el)
        stripe = .24*bell(t-.87,.034) + .28*bell(t-.080,.024)
        crease = t-.33*(q[:,0]-wr[0]) + .26*(q[:,1]-wr[1])
        stripe += .27*bell(crease-.807,.017) - .20*bell(crease-.834,.014)
        color = mix(rgb(16, 5, 46), rgb(67, 28, 137),
                    .18+.42*ss(-.4,.6,N[:,2])+.28*abs(N[:,1])+stripe)
        return mix(color, C['lace'], ss(.902,.953,t)*ss(.159,.073,np.linalg.norm(q-wr,axis=1)))
    color = mix(C['hand'], rgb(198,127,108), .46*ss(.15,-.79,N[:,2])+.33*ss(-.58,.55,N[:,1]))
    stain = np.zeros(len(P))
    for i, (_, mid, tip) in enumerate(FINGERS[side]):
        m, v = np.array(mid), np.array(tip)
        frac = ((q-m) @ (v-m))/np.dot(v-m,v-m)
        line = np.linalg.norm(q-m-frac[:, None]*(v-m),axis=1)
        start = (.29,.39,.21,.70,.76)[i] if side < 0 else (.76,.70,.38,.52,.66)[i]
        stain += ss(.014,.009,line)*ss(start-.16,start+.15,frac)
    if side == 1:
        stain += bell(q[:,0]+.014+.74*(q[:,2]-1.58),.007)*bell(q[:,2]-1.577,.034)
        stain += bell(q[:,0]-.013,.006)*bell(q[:,2]-1.532,.011)
    return mix(color, rgb(174,8,20), stain)


def along(P, rows):
    path = spline(rows, 56)
    centers = path[:, :3]
    i = cKDTree(centers).query(P)[1]
    w, h = sweep_frame(centers, (0,1,0))
    diff = P-centers[i]
    lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(centers, axis=0), axis=1))]
    u = np.sum(w[i]*diff, axis=1)/path[i,3]
    v = np.sum(h[i]*diff, axis=1)/path[i,4]
    return u, v, lengths[i]


def scales(P):
    u, v, s = along(P, TAIL)
    a = np.arctan2(u, -v)
    row = 29*s+.21*np.sin(3*a+s*13)
    col = a*9/np.pi+.36*np.cos(2*a+6*s)
    x = (col + .5*np.floor(row)) % 1 - .5
    d = row % 1 - .84 + 1.59*x*x
    return a, s, x, d


def paint_tail(P, noise):
    a, s, x, d = scales(P)
    grain = noise(P*[50,57,89])
    gleam = np.cos(2*a-4.7*s+1.76)
    color = mix(C['wine'], C['tail'], .34+.33*gleam+.39*(grain-.5))
    color = mix(color, C['red'], .85*ss(.15,.94,gleam)*ss(.24,.63,grain))
    color = mix(color, rgb(56,1,18), .65*bell(d,.10) + .45*ss(.53,.68,s))
    shimmer = ss(.38,.83,grain)*ss(-.4,.93,gleam)
    color = mix(color, rgb(255,120,142), .65*shimmer + .35*bell(d+.16,.073)*grain)
    return mix(color, rgb(255,215,205),
               .80*bell(x+.19,.169)*bell(d+.20,.11)*ss(.49,.84,grain) + .58*ss(.76,.99,shimmer))


def paint_fin(P, N):
    fields = np.array([along(P, rows) for rows in FINS])
    dist = np.abs(np.hypot(fields[:,0], fields[:,1])-1)
    u, v, s = fields[np.argmin(dist, axis=0), :, np.arange(len(P))].T
    chord = np.abs(u)
    ray = u+.34*np.sin(5*s+.3)
    color = mix(C['wine'], C['red'], .18+.62*ss(.02,.29,s)+.18*np.abs(v)-.48*chord)
    color = mix(color, rgb(77,0,11), .58*ss(.17,.97,np.cos(12*ray))*ss(.32,.03,s))
    glint = .52*bell(ray-.07,.23)*ss(.09,.24,s) + .32*bell(ray+.26,.086)*bell(s-.22,.073)
    glint += .84*bell(ray-.65,.072)*bell(s-.29,.09) + .4*ss(.0,.91,N[:,2])*ss(.15,.44,s)
    color = mix(color, rgb(255,106,121), glint)
    return mix(color, rgb(255,216,218), .8*bell(ray-.035,.086)*bell(s-.345,.062)
               +.57*bell(ray+.28,.043)*bell(s-.165,.040))


def paint(part, P, N, base, noise):
    if part == 'head':
        return face(P)
    if part == 'rim':
        return mix(C['rim'], rgb(122,18,39), ss(-.06,.72,N[:,2]))
    if part in ('hair','bang','side','mane'):
        return hair_color(part, P, N, noise)
    if part in ('dress','bodice','belt'):
        return cloth(P, N, part)
    if part == 'tail':
        return paint_tail(P, noise)
    if part == 'fin':
        return paint_fin(P, N)
    return arm_color(part, P, N)


def detail(part, HP, HN, Scales, noise):
    rough = {'head':.80, 'rim':.39, 'hair':.67, 'bang':.65, 'side':.69,
             'mane':.72, 'tail':.39, 'fin':.43}.get(part, .74)

    def surface(q):
        height = np.zeros(len(q))
        if part == 'tail':
            _, _, x, d = scales(q)
            height = .0012*bell(d+.30,.26)*(1-.70*abs(x))
        if part == 'dress':
            height = .47*folds(*q.T)[0]
        return height, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return surface
