"""ドラゴン(属性 fire)。二本足で立つ、翼のある竜。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'fire'
MOTION = 'biped_wing'      # 動きの型(mon3d_motion.js)
PALETTE = {                # sRGB 0-255
    'skin':  (172, 40, 30), 'dark': (66, 16, 22), 'belly': (236, 190, 124),
    'claw':  (238, 224, 204), 'horn': (120, 20, 24), 'gold': (240, 164, 58), 'spine': (222, 158, 96),
    'mouth': (96, 14, 22), 'tongue': (196, 70, 74), 'eye': (255, 196, 40), 'black': (16, 8, 8),
    'wing_out': (146, 38, 30), 'wing_in': (232, 160, 92),
}

# 骨: 名前 -> (親, 付け根, 先)。L が付く骨は R 側を自動で作る(L = +X)
BONES = {
    'hips':   (None,    (0, .06, .82), (0, .02, 1.0)),
    'spine':  ('hips',  (0, .02, 1.0), (0, .0, 1.2)),
    'chest':  ('spine', (0, .0, 1.2), (0, .0, 1.46)),
    'neck':   ('chest', (0, .0, 1.48), (0, -.10, 1.66)),
    'head':   ('neck',  (0, -.12, 1.72), (0, -.50, 1.78)),
    'jaw':    ('head',  (0, -.17, 1.735), (0, -.52, 1.70)),
    'tail1':  ('hips',  (0, .20, .78), (0, .42, .62)),
    'tail2':  ('tail1', (0, .42, .62), (0, .70, .45)),
    'tail3':  ('tail2', (0, .70, .45), (0, 1.00, .33)),
    'tail4':  ('tail3', (0, 1.00, .33), (0, 1.30, .31)),
    'tail5':  ('tail4', (0, 1.30, .31), (0, 1.62, .44)),
    'thighL': ('hips',  (.20, .03, .80), (.36, -.16, .47)),
    'shinL':  ('thighL', (.36, -.16, .47), (.35, .07, .17)),
    'footL':  ('shinL', (.35, .07, .17), (.38, -.20, .05)),
    'toeL':   ('footL', (.38, -.20, .05), (.39, -.38, .04)),
    'clavL':  ('chest', (.10, .02, 1.36), (.31, .02, 1.38)),
    'armL':   ('clavL', (.32, .02, 1.38), (.50, .08, 1.09)),
    'foreL':  ('armL',  (.50, .08, 1.09), (.55, -.13, .88)),
    'handL':  ('foreL', (.55, -.13, .88), (.56, -.27, .78)),
    'wingAL': ('chest', (.12, .19, 1.38), (.40, .42, 1.70)),
    'wingBL': ('wingAL', (.40, .42, 1.70), (.80, .44, 2.04)),
    'wing1L': ('wingBL', (.80, .44, 2.04), (1.62, .56, 1.22)),
    'wing2L': ('wingBL', (.80, .44, 2.04), (1.18, .66, .86)),
    'wing3L': ('wingBL', (.80, .44, 2.04), (.70, .62, .84)),
}


HEAD = ((0, -.08, 1.74), 1.20)      # 頭だけ拡大する(中心, 倍率)
BONE_XF = {'head': HEAD, 'jaw': HEAD}


def parts():
    out = []
    # ---- 体 ----
    b = Part('body', voxel=.0085, tris=2300)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'thigh', 'shin', 'foot', 'toe', 'clav', 'arm', 'fore', 'hand']
    b.ball((0, .07, .84), (.215, .19, .19), k=.05)
    b.ball((0, -.03, 1.0), (.205, .185, .22), k=.08)
    b.ball((0, .02, 1.25), (.265, .205, .235), k=.09)
    b.ball((.130, -.105, 1.335), (.155, .070, .085), rot(0, 14, -10), k=.06, mirror=True)      # 胸
    b.ball((.20, .10, 1.24), (.085, .11, .21), rot(0, -10, 0), k=.05, mirror=True)            # 広背
    b.ball((.11, .16, 1.32), (.10, .075, .15), rot(0, 14, 0), k=.05, mirror=True)             # 肩甲骨
    b.cone((.05, .08, 1.50), (.27, .05, 1.44), .085, .075, k=.06, mirror=True)                # 僧帽
    b.chain([(0, .05, 1.40, .175), (0, .0, 1.52, .14), (0, -.06, 1.63, .122), (0, -.12, 1.73, .112)], k=.05)
    b.cone((.07, -.10, 1.40), (.05, -.13, 1.66), .05, .045, k=.04, mirror=True)               # 首筋
    b.chain([(0, .12, .82, .185), (0, .34, .675, .158), (0, .62, .49, .122), (0, .92, .355, .09),
             (0, 1.2, .30, .062), (0, 1.44, .345, .038), (0, 1.62, .44, .016)], k=.05)
    # 脚
    b.ball((.275, -.03, .67), (.145, .195, .235), rot(28, -14, 0), k=.05, mirror=True)
    b.cone((.24, .03, .78), (.36, -.15, .48), .165, .105, k=.05, mirror=True)
    b.ball((.33, -.13, .60), (.095, .085, .15), rot(28, -16, 0), k=.03, mirror=True)          # 腿の前
    b.ball((.36, -.185, .475), (.072, .06, .07), k=.03, mirror=True)                          # 膝
    b.cone((.36, -.15, .46), (.35, .06, .19), .098, .060, k=.04, mirror=True)
    b.ball((.355, .0, .37), (.078, .075, .13), rot(-38, 0, 0), k=.03, mirror=True)            # ふくらはぎ
    b.cone((.35, .06, .17), (.375, -.17, .075), .072, .075, k=.04, mirror=True)
    b.cone((.35, .06, .14), (.35, .115, .05), .06, .045, k=.03, mirror=True)                  # かかと
    for x, y in ((.285, -.30), (.385, -.345), (.48, -.285)):
        b.cone((.375, -.13, .075), (x, y, .055), .062, .050, k=.018, mirror=True)
        b.ball((x, y - .01, .06), (.047, .055, .047), k=.012, mirror=True)
    # 腕
    b.ball((.325, .02, 1.385), (.118, .115, .125), rot(0, 20, 0), k=.04, mirror=True)
    b.cone((.34, .02, 1.36), (.50, .08, 1.09), .088, .066, k=.035, mirror=True)
    b.ball((.405, -.02, 1.24), (.060, .062, .105), rot(0, -30, 0), k=.025, mirror=True)       # 力こぶ
    b.ball((.45, .095, 1.23), (.056, .058, .11), rot(0, -30, 0), k=.025, mirror=True)
    b.ball((.505, .095, 1.09), (.058, .055, .055), k=.02, mirror=True)
    b.cone((.50, .07, 1.08), (.55, -.13, .89), .078, .050, k=.03, mirror=True)
    b.ball((.545, .015, 1.03), (.064, .095, .068), rot(42, 0, 0), k=.03, mirror=True)
    b.ball((.555, -.17, .855), (.060, .066, .046), rot(35, 0, 0), k=.025, mirror=True)
    for dx, dz, ln in ((-.052, -.005, .9), (-.005, .008, 1.0), (.045, .0, .92)):
        b.chain([(.555 + dx * .7, -.19, .855 + dz, .031), (.557 + dx, -.255, .828 + dz, .029), (.557 + dx * 1.05, -.255 - .045 * ln, .775 + dz, .023)], n=3, k=.010, mirror=True)
    b.chain([(.515, -.14, .845, .032), (.478, -.185, .82, .028), (.472, -.225, .79, .022)], n=3, k=.012, mirror=True)
    out.append(b)

    # ---- 頭 ----
    h = Part('head', voxel=.0048, tris=1500, bone='head')
    h.ball((0, -.19, 1.815), (.128, .150, .108), k=.03)
    h.cone((0, -.10, 1.75), (0, -.20, 1.80), .112, .115, k=.04)
    h.cone((0, -.30, 1.800), (0, -.505, 1.768), .088, .056, k=.045)
    h.ball((0, -.44, 1.762), (.076, .125, .042), k=.03)
    h.box((0, -.40, 1.832), (.026, .15, .012), rot(-9, 0, 0), round=.012, k=.025)             # 鼻筋
    h.ball((.036, -.535, 1.795), (.024, .032, .022), k=.014, mirror=True)
    h.ball((.036, -.566, 1.800), (.010, .014, .009), rot(0, 0, 20), k=.006, cut=True, mat='black', mirror=True)
    h.chain([(.030, -.435, 1.835, .016), (.072, -.365, 1.868, .026), (.112, -.28, 1.892, .032), (.150, -.17, 1.905, .030)], k=.014, mirror=True)  # 眉
    h.chain([(.066, -.50, 1.745, .016), (.088, -.40, 1.742, .020), (.110, -.27, 1.755, .034), (.115, -.17, 1.765, .042)], k=.022, mirror=True)    # 上あごの縁〜頬
    h.ball((.100, -.332, 1.826), (.036, .044, .027), rot(0, 0, 22), k=.012, cut=True, mat='black', mirror=True)
    h.ball((0, -.36, 1.690), (.058, .15, .026), k=.012, cut=True, mat='mouth')                # 口の天井
    # とさか(中央の大きな角)と横に張り出す角
    h.chain([(0, -.36, 1.86, .016), (0, -.29, 1.91, .040), (0, -.205, 1.985, .046), (0, -.12, 2.075, .032), (0, -.045, 2.17, .008)], k=.03, mat='horn')
    h.chain([(.105, -.21, 1.895, .042), (.175, -.13, 1.945, .036), (.245, -.03, 2.005, .022), (.295, .07, 2.075, .006)], k=.022, mat='horn', mirror=True)
    h.chain([(.115, -.13, 1.76, .034), (.165, -.055, 1.765, .024), (.205, .03, 1.785, .006)], k=.018, mat='horn', mirror=True)
    out.append(h)

    j = Part('jaw', voxel=.0048, tris=420, bone='jaw')
    j.chain([(.098, -.155, 1.735, .034), (.082, -.28, 1.705, .028), (.056, -.42, 1.690, .023), (.022, -.515, 1.694, .021)], k=.02, mirror=True)
    j.ball((0, -.34, 1.678), (.062, .165, .020), k=.02)
    j.ball((0, -.50, 1.688), (.036, .030, .024), k=.02)
    j.chain([(0, -.50, 1.668, .012), (0, -.485, 1.640, .010), (0, -.465, 1.612, .003)], k=.01, mat='horn')
    j.ball((0, -.35, 1.716), (.052, .135, .020), k=.008, cut=True, mat='mouth')
    j.chain([(0, -.22, 1.698, .026), (0, -.33, 1.702, .025), (0, -.43, 1.706, .016)], k=.004, mat='tongue')
    out.append(j)

    # ---- 目・牙・爪・背びれ ----
    e = Part('eyes', voxel=.0030, tris=110, bone='head')
    e.ball((.088, -.322, 1.826), (.031, .036, .026), rot(0, 0, 22), k=.001, mat='eye', mirror=True)
    out.append(e)

    t = Part('teeth_up', voxel=.0030, tris=260, bone='head')
    for x, y, s in ((.024, -.545, .8), (.048, -.505, 1.5), (.062, -.455, .8), (.071, -.41, 1.0), (.080, -.365, .8), (.088, -.32, .9)):
        t.cone((x, y, 1.738), (x * .97, y - .004, 1.738 - .027 * s), .0088 * s ** .5, .0012, k=.001, mat='claw', mirror=True)
    out.append(t)
    t = Part('teeth_low', voxel=.0030, tris=200, bone='jaw')
    for x, y, s in ((.020, -.512, .8), (.040, -.480, 1.2), (.052, -.43, .8), (.062, -.385, .9), (.070, -.34, .8)):
        t.cone((x, y, 1.700), (x, y - .002, 1.700 + .026 * s), .0080 * s ** .5, .0012, k=.001, mat='claw', mirror=True)
    out.append(t)

    c = Part('claws_foot', voxel=.0052, tris=240)
    c.bones = ['toe', 'foot', 'shin']      # かかとの皮と同じ骨に付ける(違うと爪だけ離れる)
    for x, y, d in ((.285, -.33, -.25), (.385, -.38, 0), (.48, -.315, .25)):
        c.chain([(x, y, .062, .030), (x + d * .10, y - .045, .055, .024), (x + d * .20, y - .095, .018, .004)], n=5, k=.006, mat='claw', mirror=True)
    c.chain([(.35, .13, .055, .024), (.35, .17, .045, .018), (.35, .205, .012, .004)], n=5, k=.006, mat='claw', mirror=True)
    out.append(c)
    c = Part('claws_hand', voxel=.0045, tris=240, bone='hand')
    for dx, dz, ln in ((-.052, -.005, .9), (-.005, .008, 1.0), (.045, .0, .92)):
        x, y, z = .557 + dx * 1.05, -.255 - .045 * ln, .775 + dz
        c.chain([(x, y + .004, z + .012, .021), (x, y - .012, z - .032, .017), (x, y + .006, z - .085, .003)], n=5, k=.005, mat='claw', mirror=True)
    c.chain([(.472, -.222, .797, .021), (.468, -.238, .755, .016), (.474, -.225, .71, .003)], n=5, k=.005, mat='claw', mirror=True)
    out.append(c)

    s = Part('spines', voxel=.0062, tris=700)
    s.bones = ['hips', 'spine', 'chest', 'neck', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5']
    # 背びれ: 首から尾へ。(y, z, 大きさ, 傾き)
    for y, z, k, a in ((.02, 1.735, .75, 58), (.085, 1.62, .9, 52), (.165, 1.50, 1.1, 40), (.225, 1.36, 1.25, 28), (.235, 1.21, 1.2, 18),
                       (.215, 1.06, 1.1, 22), (.27, .93, 1.05, 48), (.40, .81, 1.0, 58), (.545, .685, .92, 60), (.69, .575, .82, 64),
                       (.84, .485, .72, 68), (.985, .42, .60, 74)):
        r = np.radians(a); k *= 1.25
        d = np.array([0, np.sin(np.radians(90 - a * .45)), np.cos(np.radians(90 - a * .45))])
        up = np.array([0, np.sin(r), np.cos(r)])
        p = np.array([0, y, z])
        b0 = p - d * .02
        s.chain([(*(b0 - up * .055 * k), .026 * k), (*(b0 + d * .035 * k), .025 * k), (*(p + d * .085 * k + up * .03 * k), .015 * k), (*(p + d * .12 * k + up * .085 * k), .003)], n=4, k=.012, mat='spine')
    out.append(s)

    g = Part('tailblade', voxel=.0055, tris=240, bone='tail5')
    g.chain([(0, 1.50, .365, .030), (0, 1.66, .46, .032), (0, 1.79, .58, .020), (0, 1.86, .74, .004)], n=5, k=.02, mat='gold')
    g.chain([(.01, 1.52, .37, .024), (.075, 1.64, .43, .021), (.145, 1.74, .53, .004)], n=5, k=.015, mat='gold', mirror=True)
    out.append(g)

    for p in out:
        if p.bone in ('head', 'jaw'): p.xf = HEAD

    # ---- 翼の骨 ----
    w = Part('wingbone', voxel=.0070, tris=900)
    w.bones = ['wingA', 'wingB', 'wing1', 'wing2', 'wing3']
    w.chain([(.10, .16, 1.36, .070), (.24, .32, 1.55, .058), (.40, .42, 1.70, .046)], k=.02, mirror=True)
    w.chain([(.40, .42, 1.70, .050), (.58, .455, 1.88, .038), (.80, .44, 2.04, .036)], k=.02, mirror=True)
    for f in FINGERS:
        w.chain([(*p, r) for p, r in zip(f, (.030, .023, .016, .005))], k=.012, mirror=True)
    w.chain([(.80, .44, 2.05, .034), (.805, .41, 2.12, .026), (.80, .35, 2.19, .005)], n=5, k=.008, mat='claw', mirror=True)
    out.append(w)
    return out


FINGERS = [
    [(.80, .44, 2.04), (1.18, .52, 1.96), (1.47, .57, 1.64), (1.62, .56, 1.20)],
    [(.80, .44, 2.04), (1.00, .56, 1.72), (1.13, .64, 1.30), (1.17, .66, .86)],
    [(.80, .44, 2.04), (.82, .55, 1.68), (.77, .61, 1.26), (.68, .62, .84)],
]


def sheets():
    """うすい膜。(名前, 左の線, 右の線, 上の線, 縁のえぐれ, たるみ, 骨)"""
    root = [(.80, .44, 2.04), (.58, .455, 1.88), (.40, .42, 1.70), (.24, .32, 1.55), (.13, .20, 1.40)]
    body = [(.13, .20, 1.40), (.15, .235, 1.28), (.15, .24, 1.14), (.13, .22, 1.02)]
    wb = ['wingA', 'wingB', 'wing1', 'wing2', 'wing3']
    S = dict(mirror=True, out='wing_out', inn='wing_in', facing=(0, 1, 0), bones=wb)
    fin = dict(mirror=True, xf=HEAD, out='horn', inn='wing_in', facing=(0, 1, 0), bone='head')
    return [
        dict(name='web1', a=FINGERS[0], b=FINGERS[1], top=None, scallop=.24, sag=.05, res=(7, 9), **S),
        dict(name='web2', a=FINGERS[1], b=FINGERS[2], top=None, scallop=.20, sag=.05, res=(7, 9), **S),
        dict(name='web3', a=FINGERS[2], b=body, top=root, scallop=.22, sag=.06, res=(8, 9), **S),
        # 耳のひれ
        dict(name='fin1', a=[(.118, -.13, 1.86), (.20, -.09, 1.88), (.275, -.02, 1.90)], b=[(.118, -.13, 1.80), (.19, -.09, 1.80), (.255, -.02, 1.79)], top=None, scallop=.3, sag=.006, res=(4, 4), **fin),
        dict(name='fin2', a=[(.118, -.13, 1.80), (.19, -.09, 1.80), (.255, -.02, 1.79)], b=[(.115, -.12, 1.745), (.165, -.08, 1.735), (.21, -.02, 1.70)], top=None, scallop=.3, sag=.006, res=(4, 4), **fin),
    ]


def belly_mask(P, N):
    """腹の甲板の範囲(0-1)。首の前から腹の下、尾の裏まで"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    w = np.interp(z, [.62, .75, .95, 1.15, 1.32, 1.50, 1.66, 1.74], [.05, .11, .145, .155, .150, .095, .075, .060])
    front = ss(.02, -.05, y - np.interp(z, [.7, 1.0, 1.4, 1.7], [.0, -.03, -.01, -.10])) * ss(w + .012, w - .006, x) * ss(.60, .70, z)
    under = ss(-.35, -.62, N[:, 2]) * ss(.10, .18, y) * ss(1.45, 1.2, y) * ss(.095, .075, x * (1 + y * .3)) * ss(.9, .8, z)
    return np.maximum(front, under)


def displace(part, P, N):
    """法線の向きへ押し出す量。甲板の段・背のうろこ"""
    d = np.zeros(len(P))
    if part == 'body':
        m = belly_mask(P, N)
        s = np.where(P[:, 1] > .12, P[:, 1] * 1.05 + 5, P[:, 2] - .10 * (P[:, 0] / .15) ** 2 * .35)
        f = (s / .078) % 1.0
        plate = np.where(P[:, 1] > .12, 1 - f, f)
        d += m * (.007 + .012 * plate ** 1.6 - .012 * ss(.10, .0, np.minimum(f, 1 - f)))
    return d


def paint(part, P, N, C, noise):
    """C: 部品の色(線形ではなく0-1のsRGB)を受け取り、模様を足して返す"""
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * t[:, None]
    z, y, x = P[:, 2], P[:, 1], np.abs(P[:, 0])
    if part == 'body':
        C = mix(C, col['dark'], .62 * ss(.0, .8, N[:, 1]) * ss(.5, .9, z) + .0)
        C = mix(C, col['dark'], .60 * ss(.35, .05, z) * ss(.9, .5, y))
        stripe = ss(.15, .55, noise(P * [7, 7, 14])) * ss(.05, .4, N[:, 1])
        C = mix(C, np.array([232, 120, 52]) / 255, .38 * stripe)
        C = mix(C, np.array([222, 62, 36]) / 255, .35 * ss(.2, .9, N[:, 2]) * ss(.9, 1.3, z))
        b = col['belly'][None] * (1 - .10 * noise(P * 9)[:, None])
        b = mix(b, np.array([206, 120, 62]) / 255, .55 * ss(.08, .15, x))
        m = belly_mask(P, N)
        C = C + (b - C) * m[:, None]
    elif part in ('head', 'jaw'):
        C = mix(C, col['dark'], .5 * ss(1.86, 1.93, z) * ss(.05, .0, x) + .35 * ss(-.2, .0, y))
        lip = ss(1.755, 1.735, z) * ss(-.12, -.2, y) if part == 'head' else ss(1.70, 1.675, z)
        C = mix(C, col['belly'], .85 * lip * ss(-.6, .1, -N[:, 2] * (part == 'head') + .5))
        tip = ss(1.99, 2.14, z)
        C = mix(C, np.array([250, 150, 60]) / 255, .55 * tip)
    elif part == 'eyes':
        ring = np.sqrt((.8 * (x - .088) + .6 * (y + .322)) ** 2 + (z - 1.826) ** 2)
        C = mix(C, np.array([214, 70, 10]) / 255, ss(.010, .024, ring))
        C = mix(C, col['black'], ss(.0235, .027, ring))
        C = np.where(((np.abs(.8 * (x - .088) + .6 * (y + .322)) < .0065) & (np.abs(z - 1.826) < .022))[:, None], col['black'], C)
    elif part == 'wingbone':
        C = mix(C, col['dark'], .35 * ss(.0, .8, N[:, 1]))
    elif part in ('claws_foot', 'claws_hand'):
        pass
    elif part == 'spines':
        C = C * (.62 + .5 * noise(P * 14))[:, None]
    return C


# 骨の太さ(重みのなじみ幅に使う)
BONE_R = {'hips': .20, 'spine': .20, 'chest': .22, 'neck': .13, 'head': .15, 'jaw': .06, 'tail1': .16, 'tail2': .13, 'tail3': .10, 'tail4': .08, 'tail5': .06,
          'thigh': .14, 'shin': .09, 'foot': .08, 'toe': .07, 'clav': .12, 'arm': .09, 'fore': .08, 'hand': .07,
          'wingA': .08, 'wingB': .08, 'wing1': .10, 'wing2': .10, 'wing3': .10}
# 画像の割り当て(大きいほど細かく描ける)
TEXEL = {'head': 1.9, 'jaw': 1.7, 'eyes': 3.0, 'teeth_up': 1.0, 'teeth_low': 1.0, 'claws_hand': .9, 'claws_foot': .9,
         'web1': .62, 'web2': .62, 'web3': .62, 'spines': .8, 'tailblade': .8}


def detail(part, HP, HN, Scales, noise):
    """画素の細かさの凹凸。(高さ, くぼみ0-1, 色むら0-1, つやの無さ) を返す関数を作る"""
    flat = lambda q, r=.6: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))
    if part in ('body', 'head', 'jaw', 'wingbone'):
        P, N = HP, HN
        if part == 'body':
            size = .021 + .013 * ss(.1, .7, N[:, 1]) + .008 * ss(1.0, .6, P[:, 2]) - .007 * ss(.25, .1, P[:, 2]) - .004 * ss(.4, .5, np.abs(P[:, 0]))
        elif part == 'wingbone': size = np.full(len(P), .019)
        else: size = .0125 + .007 * ss(-.35, -.1, P[:, 1])
        sc = Scales(P, size)
        amt = {'body': .62, 'head': .50, 'jaw': .45, 'wingbone': .5}[part]

        def f(q):
            h, cv, tone = sc(q)
            fine = noise(q * 95) * .0010
            if part == 'body':
                m = belly_mask(q, np.tile([0, -.4, -.9], (len(q), 1)) if False else _N(q))
                wr = noise(q * [30, 30, 120]) * .0022
                return h * amt * (1 - m) + wr * m + fine, cv * (1 - m) + m, tone * (1 - m) + .5 * m, .50 + .12 * m
            horn = ss(1.925, 1.96, q[:, 2]) if part == 'head' else 0 * q[:, 2]
            ring = np.sin((q[:, 2] + q[:, 1] * .6) * 230) * .0011
            return h * amt * (1 - horn) + ring * horn + fine, cv * (1 - horn) + horn, tone * (1 - horn) + .5 * horn, .50 - .08 * horn
        from scipy.spatial import cKDTree
        tree = cKDTree(HP[::3]); hn = HN[::3]
        _N = lambda q: hn[tree.query(q, workers=-1)[1]]
        return f
    if part == 'eyes': return lambda q: flat(q, .12)
    if part.startswith(('claws', 'teeth')): return lambda q: (noise(q * [160, 160, 40]) * .0010, np.ones(len(q)), noise(q * 22), np.full(len(q), .32))
    return lambda q: (noise(q * [200, 60, 60]) * .0026, np.ones(len(q)), noise(q * 30), np.full(len(q), .45))


def paint_sheet(name, side, P, UV, base, noise):
    """膜の色。骨の根元から枝分かれする血管と、縁の焼けた色"""
    u, v = UV[:, 0], UV[:, 1]
    vein = np.abs(np.sin((u * 3 + .35 * noise(P * 6) + v * .9) * np.pi * 1.5))
    vein = ss(.10, .0, vein) * ss(1.0, .3, v) + .5 * ss(.07, .0, np.abs(noise(P * 11) - .5))
    edge = ss(.62, .84, v)
    bone = ss(.12, .0, np.minimum(u, 1 - u))
    c = np.tile(base, (len(P), 1)) * (.86 + .24 * noise(P * 5))[:, None]
    dk = base * (.42 if side == 'out' else .62)
    c = c + (dk - c) * np.clip(.55 * vein + .75 * edge + .30 * bone, 0, 1)[:, None]
    if side == 'in': c = c + (np.array([.80, .22, .10]) - c) * (.65 * edge + .25 * ss(.35, .0, v))[:, None]
    hgt = lambda q: noise(q * 11) * .010 + noise(q * 60) * .0012
    return c, hgt, np.full(len(P), .62)
