"""人の体つきの共通部品(身長約1.8・4.5頭身)。同じ体つきのモンスターとスキンは、ここから体・顔・髪を呼んで服だけ作る。
顔と手足の位置はここの数字が正。服は体の太さに少し足した棒(shell)で重ねる。"""
import numpy as np
from sculpt import rot, smoothstep as ss

BONES = {
    'hips':   (None, (0, .02, .80), (0, .02, .90)), 'spine': ('hips', (0, .02, .92), (0, .02, 1.04)), 'chest': ('spine', (0, .02, 1.04), (0, .02, 1.22)), 'neck': ('chest', (0, .02, 1.26), (0, .0, 1.34)),
    'head':   ('neck', (0, .0, 1.36), (0, -.01, 1.72)),
    'thighL': ('hips', (.085, .02, .78), (.11, -.01, .44)), 'shinL': ('thighL', (.11, -.01, .44), (.12, .03, .11)), 'footL': ('shinL', (.12, .03, .11), (.122, -.09, .035)),
    'clavL':  ('chest', (.05, .02, 1.22), (.15, .02, 1.21)), 'armL': ('clavL', (.175, .02, 1.20), (.31, .03, 1.00)), 'foreL': ('armL', (.31, .03, 1.00), (.40, -.04, .80)), 'handL': ('foreL', (.40, -.04, .80), (.425, -.07, .70)),
}
BONE_R = {'hips': .15, 'spine': .11, 'chest': .13, 'neck': .06, 'head': .2, 'thigh': .10, 'shin': .07, 'foot': .06, 'clav': .07, 'arm': .06, 'fore': .05, 'hand': .05,
          'hair1': .14, 'hair2': .14, 'skirt': .2, 'cape1': .2, 'cape2': .2, 'ear1': .08, 'ear2': .08, 'tail1': .08, 'tail2': .07, 'tail3': .06, 'tail4': .05, 'wingA': .1, 'wingB': .1, 'wing1': .1, 'wing2': .1, 'tool': .1, 'crest1': .1}
HAIR = {'hair1': ('head', (0, .16, 1.46), (0, .22, 1.12)), 'hair2': ('hair1', (0, .22, 1.12), (0, .22, .76))}
BODY = ['hips', 'spine', 'chest', 'neck', 'clav', 'arm', 'fore', 'hand', 'thigh', 'shin', 'foot']
TORSO = [(0, .02, .80, .112), (0, .016, .95, .090), (0, .012, 1.10, .108), (0, .02, 1.20, .092)]
ARM = [(.175, .02, 1.20, .046), (.245, .028, 1.10, .040), (.31, .03, 1.0, .034), (.36, -.005, .90, .035), (.40, -.04, .80, .026)]
LEG = [(.085, .02, .80, .092), (.10, .0, .62, .078), (.11, -.01, .44, .053), (.116, .012, .31, .055), (.12, .03, .12, .035)]
HC = np.array([0, .0, 1.56])


def fat(line, d): return [(*p[:3], p[3] + d) for p in line]


def part_of(line, z0, z1, d=0.0):
    """棒の一部だけ(z0から下・z1から上は無し)を太さ d 足して取り出す。袖・靴下・手袋に"""
    a = np.array(line); o = np.argsort(a[:, 2]); z = np.linspace(z1, z0, 6)
    return [tuple(np.interp(q, a[o, 2], a[o, i]) + (d if i == 3 else 0) for i in range(4)) for q in z]


def body(p, mat='skin', legs=True, hands=True, feet=True, arms=True, w=1.0):
    p.soft = .0035
    p.chain(fat(TORSO, (w - 1) * .1), k=.04, mat=mat); p.cone((.04, .02, 1.225), (.165, .02, 1.205), .050, .047, k=.04, mat=mat, mirror=True)
    p.chain([(0, .025, 1.20, .055), (0, .012, 1.30, .044), (0, .0, 1.40, .044)], k=.03, mat=mat)
    if arms: p.chain(ARM, k=.02, mat=mat, mirror=True)
    if arms and hands: hand(p, mat)
    if legs: p.chain(LEG, k=.03, mat=mat, mirror=True)
    if legs and feet: p.ball((.121, -.025, .046), (.046, .098, .044), k=.03, mat=mat, mirror=True)


def hand(p, mat='skin', s=1.0, fist=False):
    c = np.array([.412, -.053, .752]); p.ball(c, (.026 * s, .035 * s, .042 * s), k=.015, mat=mat, mirror=True)
    for i, dy in enumerate((-.026, -.009, .009, .024)):
        q = c + np.array([.004, dy, -.030]) * s; l = (.050, .058, .054, .042)[i] * s
        if fist: p.chain([(*q, .012 * s), (q[0] - .006, q[1], q[2] - .024 * s, .013 * s), (q[0] - .034 * s, q[1], q[2] - .016 * s, .012 * s)], n=3, k=.006, mat=mat, mirror=True)
        else: p.chain([(*q, .0115 * s), (q[0] + .004, q[1] - .004, q[2] - l * .55, .0105 * s), (q[0] - .002, q[1] - .008, q[2] - l, .007 * s)], n=3, k=.006, mat=mat, mirror=True)
    p.chain([(c[0] - .010, c[1] - .026 * s, c[2] + .012, .012 * s), (c[0] - .012, c[1] - .050 * s, c[2] - .012, .011 * s), (c[0] - .014, c[1] - .056 * s, c[2] - .034 * s, .007 * s)], n=3, k=.008, mat=mat, mirror=True)


def head(p, mat='skin', ears=0):
    """ears: 0=なし(髪に隠す) / 長さ=とがり耳"""
    p.ball(HC, (.200, .202, .200), k=.02, mat=mat); p.ball((0, -.052, 1.462), (.138, .125, .098), k=.09, mat=mat); p.ball((0, -.105, 1.402), (.045, .042, .030), k=.05, mat=mat)
    p.ball((0, -.200, 1.462), (.010, .012, .009), k=.012, mat=mat)
    if ears: p.chain([(.185, .0, 1.50, .036), (.185 + ears * .5, .035, 1.525, .028), (.185 + ears, .075, 1.565, .003)], n=5, k=.02, mat=mat, mirror=True)


def on_head(x, z, r=.226):
    return -np.sqrt(max(r * r - x * x - (z - 1.575) ** 2, 1e-4))


def hair(p, mat='hair', back=.80, side=1.20, fringe=1.575, n=6, flare=.05, vol=1.0, curl=0.0):
    """髪。back/side=毛先の高さ(None=なし)、fringe=前髪の先の高さ。骨は head(前髪) / hair1 hair2(後ろ髪)"""
    p.ball((0, .012, 1.582), (.224 * vol, .226 * vol, .216 * vol), k=.02, mat=mat); p.ball((0, -.215, 1.455), (.150, .150, .165), k=.02, cut=True, mat='skin' if mat == 'skin' else mat)
    for i, x in enumerate((0, .052, .102, .148)):           # 前髪
        zf = fringe + (.012, -.008, .006, -.030)[i]; y1, y2 = on_head(x * .8, 1.70), on_head(x, zf, .232)
        p.chain([(x * .35, on_head(x * .35, 1.775) - .002, 1.775, .030), (x * .85, y1 - .004, 1.695, .038), (x * 1.0, y2 - .002, (1.695 + zf) / 2, .032), (x * 1.04 + .004, y2 + .004, zf, .003)], n=5, k=.012, mat=mat, mirror=x > 0)
    if side is not None:
        for x, y, r in ((.188, -.095, .036), (.205, -.035, .040)):
            p.chain([(x * .92, y * .9, 1.66, r), (x, y, 1.52, r), (x * 1.04 + curl * .3, y - .005, (1.52 + side) / 2, r * .85), (x * .98, y - .01, side + (.04 if y > -.06 else 0), .003)], n=6, k=.018, mat=mat, mirror=True)
    if back is not None:
        for i in range(n):
            a = np.radians(i * 100 / (n - 1)); s, c = np.sin(a), np.cos(a); L = back + .10 * (i / (n - 1)) ** 2 + (.04 if i % 2 else 0); m = (1.50 + L) / 2
            p.chain([(.185 * s, .02 + .185 * c, 1.62, .055), (.205 * s, .02 + .200 * c, 1.44, .058), ((.205 + flare * .7) * s + curl * (1 if i % 2 else -.6), .03 + .205 * c, m, .054), ((.200 + flare) * s, .04 + (.19 + flare * .5) * c, L, .003)], n=8, k=.020, mat=mat, mirror=i > 0)


def mixer(PALETTE):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    return col, lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]


def face(P, C, iris, irisd, lash, mix, x0=.080, z0=1.500, w=.046, h=.052, tilt=0.0, brow=None, browtilt=0.0, mouth=(150, 60, 70), smile=1.0, blush=None, cat=False):
    """瞳・まつ毛・まゆ・口を描く。tilt>0 でつり目"""
    k = lambda c: np.array(c) / 255
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; f = ss(-.09, -.12, y)
    u = (x - x0) / w; v = (z - z0 - tilt * (x - x0)) / h; r = np.hypot(u, v * np.where(v < 0, 1.12, 1.0))
    C = mix(C, k((250, 250, 255)), ss(1.02, .96, r) * f); C = mix(C, k((168, 170, 206)), .5 * ss(1.0, .9, r) * ss(.35, .8, v) * f)
    ir = np.hypot(u / .70, v / .98); c = k(irisd) + (k(iris) - k(irisd)) * ss(.45, -.75, v)[:, None]; c = c + (1 - c) * (.35 * ss(.5, .2, np.hypot(u / .55, (v + .55) / .32)))[:, None]
    C = C + (c - C) * (ss(1.0, .93, ir) * ss(1.02, .97, r) * f)[:, None]; C = mix(C, k(irisd) * .45, .8 * ss(.10, .03, np.abs(ir - .95)) * ss(1.0, .97, r) * f)
    C = mix(C, k(irisd) * .3, ss(1.0, .85, np.hypot(u / (.12 if cat else .30), v / .48)) * f)
    s = P[:, 0] * np.sign(P[:, 0]) if False else P[:, 0]; hu = (np.abs(s) - x0) / w * np.sign(s)      # 光は両目とも同じ側に入る
    C = mix(C, np.ones(3), ss(1.0, .8, np.hypot((hu + .26) / .20, (v - .40) / .24)) * f); C = mix(C, np.ones(3), .85 * ss(1.0, .7, np.hypot((hu - .28) / .11, (v + .42) / .12)) * f)
    t = v - np.sqrt(np.clip(1 - np.minimum(np.abs(u), 1) ** 2, 0, 1)) * .98; th = .15 + .17 * ss(-.8, .9, u)
    C = mix(C, k(lash), ss(th, th * .7, np.abs(t - .04)) * ss(1.16, 1.06, np.abs(u)) * (v > -.15) * f); C = mix(C, k(lash), .9 * ss(.10, .05, np.abs(v - .12 - (u - 1.05) * .9)) * ss(.88, .95, u) * ss(1.42, 1.25, u) * f)
    C = mix(C, k(lash), .55 * ss(.07, .03, np.abs(v + np.sqrt(np.clip(1 - u ** 2, 0, 1)) * .90)) * ss(.75, .55, np.abs(u - .1)) * (v < 0) * f)
    b = brow or lash; C = mix(C, k(b), ss(.0060, .0035, np.abs(z - (z0 + h * 1.55 + .012 - 2.2 * (x - x0) ** 2 + (tilt + browtilt) * (x - x0)))) * ss(.046, .036, np.abs(x - x0)) * f)
    C = mix(C, k(mouth), ss(.0042, .0022, np.abs(z - (1.416 + smile * 5.5 * x * x))) * ss(.030, .024, x) * f)
    if blush: C = mix(C, k(blush), .45 * ss(.034, .008, np.hypot(x - .115, (z - 1.440) * 1.4)) * f)
    return C


def strands(q, noise):
    g = noise(q * [46, 46, 5]); return g * .0052 + noise(q * [110, 110, 12]) * .0016, .72 + .28 * g, .6 * g + .4 * noise(q * [20, 20, 3])


def shine(P, C, mix, light, mask=1, z=1.67):
    """髪のつや(天使の輪)"""
    return mix(C, np.array(light) / 255, .55 * ss(.030, .010, np.abs(P[:, 2] - z - .012 * np.sin(np.arctan2(P[:, 0], P[:, 1]) * 22))) * mask)


def fringe_ring(p, z, r, ln, mat, n=14, y0=.02, sq=1.0, rad=.030, out=.35, k=.014, seed=0, front=None):
    """すその毛や布のぎざぎざを1周。front=正面を空ける角度"""
    rng = np.random.default_rng(seed)
    for i in range(n):
        a = np.pi * (i + .5) / n - np.pi / 2                # 右半身ぶん。残りは鏡写し
        if front and a < -np.pi / 2 + np.radians(front): continue
        c, s = np.cos(a), np.sin(a); L = ln * rng.uniform(.75, 1.2)
        p.cone((r * c, y0 + r * sq * s, z), ((r + out * L) * c, y0 + (r + out * L) * sq * s, z - L), rad, .003, k=k, mat=mat, mirror=True)
