"""黒衣の大剣使い(デュラハンのSSR)。傷だらけの銀の鎧に金の飾り、破れた黒い外套。身の丈ほどある片刃の鉄塊を持つ。
【覚醒】(guts_ssr_awake.py)も同じ骨と剣と外套を使う。顔の傷・束ねた黒髪・肩の青い灯・背に刻みのある片刃は、このゲームだけの形。"""
import numpy as np
import dullahan as B
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from dullahan import MOTION

NAME = 'guts_ssr'
CRISP = True
EXTRA = {'glow': .30, 'dim': .72, 'bound': 1.9}
PALETTE = {'skin': (196, 142, 106), 'steel': (120, 122, 130), 'steeld': (58, 58, 66), 'steell': (206, 208, 216), 'gold': (214, 172, 82), 'goldd': (118, 82, 30), 'black': (34, 32, 36), 'blackd': (14, 13, 17), 'leather': (92, 58, 40), 'leatherd': (48, 30, 24), 'cloth': (40, 39, 44), 'clothd': (22, 21, 26), 'hair': (36, 34, 38), 'fur': (150, 134, 116), 'grip': (150, 128, 104), 'iron': (62, 62, 68), 'flame': (90, 190, 255), 'flamel': (230, 250, 255), 'ember': (255, 60, 24)}
SHADE = (.44, .42, .46)
BONES = {**B.BONES, 'cape1': ('chest', (0, .16, 1.42), (0, .28, .96)), 'cape2': ('cape1', (0, .28, .96), (0, .42, .36))}
BONE_R = {**B.BONE_R, 'cape1': .3, 'cape2': .3}
TEXEL = {'head': 2.8, 'hair': 1.0, 'blade': 1.2, 'chest': 1.2, 'under': .7}
HX = ((0, .0, 1.53), 1.14)
O, R8 = np.array([.475, -.075, .655]), rot(8.4)
at = lambda x, y, z: O + R8 @ np.array([x, y, z])
UARM = [(.27, .02, 1.36, .095), (.375, .025, 1.30, .100), (.415, .035, 1.16, .082), (.44, .04, 1.03, .062)]
FARM = [(.44, .04, 1.03, .066), (.458, .02, .93, .072), (.468, -.02, .76, .050)]
THIGH = [(.105, .02, .87, .125), (.145, .0, .70, .112), (.165, -.02, .52, .078)]
SHIN = [(.165, -.02, .50, .075), (.170, .02, .36, .082), (.175, .03, .14, .054)]
CUIR = [(1.43, .20, .13, .02), (1.36, .285, .185, .01), (1.26, .270, .195, .005), (1.14, .220, .165, .01), (1.04, .195, .150, .02)]


def P_(out, name, bone, tris, voxel=.0080, only=False, soft=.0016):
    p = Part(name, voxel=voxel, tris=tris, bone=bone, only=only); p.soft = soft; out.append(p); return p


def under(o):
    """鎧の下の体(黒い布と革)"""
    u = P_(o, 'under', None, 1500, .0105); u.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    H.stack(u, [(1.40, .21, .13, .02), (1.25, .24, .16, .01), (1.05, .175, .135, .02), (.92, .185, .145, .02), (.84, .17, .13, .02)], n=14, mat='black', k=.04); u.chain([(0, .02, 1.40, .10), (0, .03, 1.45, .055)], k=.03, mat='black')
    for l in (UARM, FARM, THIGH, SHIN): u.chain(l, k=.02, mat='black', mirror=True)


def fists(o, mat):
    h = P_(o, 'hand', 'hand', 520, .0066); h.ball((.473, -.050, .672), (.046, .054, .056), k=.02, mat=mat, mirror=True)
    for z in (.704, .678, .652, .628): h.chain([(.505, -.070, z, .017), (.500, -.108, z, .018), (.460, -.116, z, .016)], n=3, k=.006, mat=mat, mirror=True)


def blade(o):
    """片刃の鉄塊。背はまっすぐで刻みがあり、刃の側だけ光る。先は背へ向けて斜めに切り落とした形"""
    e = P_(o, 'blade', 'tool', 1300, .0082, 'R')
    e.cone(at(0, .36, 0), at(0, -.16, 0), .021, .021, k=.002, mat='grip'); e.block(at(0, .385, 0), (.034, .034, .036), R8, chip=.5, seed=3, k=.004, mat='iron'); e.block(at(0, -.175, 0), (.040, .036, .100), R8, chip=.5, seed=4, k=.004, mat='iron')
    e.block(at(0, -.80, .0), (.027, .60, .135), R8, taper=(.9, 1), chip=.10, seed=5, k=.003, mat='steel'); e.box(at(0, -1.52, -.115), (.2, .30, .105), R8 @ rot(-38), k=.003, cut=True, mat='steell')
    for y in (-.42, -.56, -.70): e.box(at(0, y, .142), (.1, .024, .024), R8 @ rot(45), k=.002, cut=True, mat='iron')
    e.cone(at(-.045, -.235, 0), at(.045, -.235, 0), .062, .062, k=.002, mat='iron'); e.cone(at(-.052, -.235, 0), at(.052, -.235, 0), .020, .020, k=.002, mat='steel')
    for i in range(3): e.cone(at(0, .39, -.03), at(.012 * (i - 1), .42 + .02 * i, -.17), .010, .004, k=.004, mat='grip')


def sheets():
    """肩から下がる破れた外套。隣り合う線の長さを変えて、すそをぎざぎざにする"""
    top = [(0, .15, 1.45), (.10, .15, 1.455), (.19, .13, 1.45), (.27, .10, 1.44), (.33, .05, 1.42), (.36, -.01, 1.39)]; bot = [(0, .50, .30), (.15, .52, .14), (.31, .48, .32), (.46, .46, .12), (.58, .38, .34), (.70, .28, .20)]
    L = []
    for t, b in zip(top, bot): t, b = np.array(t), np.array(b); L.append([tuple(t), tuple(t + (b - t) * .33 + [0, .045, 0]), tuple(t + (b - t) * .68 + [0, .020, 0]), tuple(b)])
    return [dict(name='cape', mirror=True, a=L[i], b=L[i + 1], top=None, scallop=.20, sag=.05 * (-1) ** i, res=(5, 11), out='cloth', inn='clothd', facing=(0, 1, .2), bones=['chest', 'cape1', 'cape2']) for i in range(5)]


def scarf(o):
    s = P_(o, 'scarf', 'chest', 1000, .0090, soft=.003)
    for z, q, a in ((1.440, .215, 0), (1.485, .178, 8), (1.522, .145, -6)): s.chain([(q * np.cos(t), .01 + q * .85 * np.sin(t), z + .014 * np.sin(2 * t + a) - .03 * max(-np.sin(t), 0), .044) for t in np.linspace(0, 2 * np.pi, 15)], n=2, k=.016, mat='cloth')
    s.cone((0, -.17, 1.44), (.0, -.20, 1.33), .06, .012, k=.03, mat='cloth')


def parts():
    o = []; under(o); fists(o, 'black'); scarf(o); blade(o)
    c = P_(o, 'chest', None, 1500, .0082); c.bones = ['chest', 'spine']; H.stack(c, CUIR, n=16, mat='steel', k=.02); c.ball((.115, -.120, 1.300), (.130, .085, .095), rot(0, 0, -10), k=.014, mat='steel', mirror=True); c.box((0, -.2, 1.02), (.3, .2, .035), rot(0, 28, 0), k=.004, cut=True, mat='black', mirror=True)
    for z in (1.185, 1.125, 1.075): c.chain([(0, -.175, z - .022, .013), (.10, -.155, z, .012), (.19, -.06, z + .02, .010)], k=.004, mat='steel', mirror=True)
    c.block((0, -.225, 1.30), (.030, .012, .034), rot(0, 45, 0), chip=.3, k=.002, mat='gold')
    p = P_(o, 'pauldron', 'clav', 620); p.ball((.360, .02, 1.355), (.130, .140, .115), rot(0, 14, 0), k=.006, mat='steel', mirror=True)
    g = P_(o, 'bigpad', 'clav', 760, .0074, True); g.ball((.375, .01, 1.385), (.158, .165, .118), rot(0, 16, 0), k=.004, mat='steel'); g.ball((.385, .01, 1.335), (.172, .178, .034), rot(0, 22, 0), k=.004, mat='gold')          # 左肩だけ大きく、金の角が並ぶ
    for y, l in ((-.10, .13), (.0, .17), (.10, .13)): g.cone((.48, y, 1.40), (.48 + l, y * 1.3, 1.47 + l * .35), .034, .002, k=.010, mat='gold')
    a = P_(o, 'armplate', 'arm', 420); a.chain([(q[0], q[1], q[2], q[3] + .014) for q in UARM[1:3]], k=.01, mat='steel', mirror=True); a.cone((.425, .035, 1.13), (.432, .038, 1.10), .092, .094, k=.004, mat='leather', mirror=True)
    f = P_(o, 'gauntlet', 'fore', 640); f.chain([(.447, .035, 1.00, .082), (.460, .012, .90, .086), (.467, -.018, .78, .066)], k=.01, mat='steel', mirror=True); f.ball((.445, .075, 1.03), (.050, .045, .050), k=.01, mat='steel', mirror=True)
    for z, r in ((.955, .092), (.80, .076)): f.cone((.455 + (.955 - z) * .08, .022 - (.955 - z) * .22, z), (.457 + (.955 - z) * .08, .018 - (.955 - z) * .22, z - .018), r, r, k=.003, mat='leather', mirror=True)
    w = P_(o, 'waist', 'hips', 1000); w.cone((0, .02, 1.02), (0, .02, .975), .200, .200, k=.004, mat='leather'); w.block((0, -.185, .995), (.040, .014, .034), chip=.3, k=.002, mat='steel'); w.block((.235, .0, .93), (.045, .075, .070), chip=.3, seed=7, k=.006, mat='leather', mirror=True); w.block((.170, -.135, .94), (.040, .040, .060), rot(0, 0, 30), chip=.3, seed=8, k=.006, mat='leather', mirror=True)
    w.chain([(.0, -.150, .93, .070), (0, -.140, .84, .045)], k=.02, mat='leather')
    t = P_(o, 'thigh', 'thigh', 640); t.chain([(.125, .0, .82, .130), (.150, -.008, .68, .122), (.165, -.022, .57, .094)], k=.02, mat='steel', mirror=True); t.box((.0, .02, .84), (.075, .3, .12), rot(0, 8, 0), k=.006, cut=True, mat='black', mirror=True)
    s = P_(o, 'greave', 'shin', 1000); s.chain([(.166, -.020, .47, .088), (.171, .015, .36, .096), (.175, .028, .22, .074)], k=.02, mat='steel', mirror=True); s.block((.166, -.075, .52), (.062, .045, .050), chip=.4, seed=9, k=.012, mat='gold', mirror=True)
    for dx, l in ((0, .13), (.045, .09), (-.045, .09)): s.cone((.166 + dx, -.105, .52), (.166 + dx * 1.9, -.165, .54 + l * .75), .024, .002, k=.008, mat='gold', mirror=True)
    for i in range(10): q = i * np.pi / 5; s.cone((.175 + .055 * np.cos(q), .028 + .055 * np.sin(q), .235), (.175 + .092 * np.cos(q), .026 + .092 * np.sin(q), .12 - .02 * (i % 2)), .034, .006, k=.012, mat='fur', mirror=True)
    b = P_(o, 'boot', 'foot', 480); b.ball((.178, -.050, .062), (.070, .150, .062), k=.02, mat='steel', mirror=True); b.box((0, 0, -.06), (1, 1, .062), k=.004, cut=True, mat='blackd'); b.ball((.178, -.165, .052), (.056, .050, .046), k=.006, mat='gold', mirror=True); b.ball((.176, .03, .10), (.062, .066, .07), k=.02, mat='steel', mirror=True)
    face(o); return o


def face(o):
    """大人の男の頭。四角いあご、張ったほお骨、深い眉、短く逆立つ黒髪(大きさは HX で決める)"""
    h = P_(o, 'head', 'head', 2400, .0042, soft=.004); M = dict(mat='skin', mirror=True)
    h.ball((0, .020, 1.745), (.086, .106, .098), k=.02, mat='skin'); h.ball((0, -.030, 1.690), (.076, .080, .100), k=.03, mat='skin'); h.cone((0, .025, 1.46), (0, .005, 1.62), .070, .062, k=.02, mat='skin'); h.cone((.030, -.060, 1.47), (.060, .012, 1.622), .014, .014, k=.02, **M)
    h.cone((.060, .0, 1.634), (.028, -.080, 1.598), .017, .022, k=.026, **M); h.ball((.046, -.050, 1.648), (.030, .040, .036), k=.024, **M); h.ball((0, -.092, 1.594), (.034, .022, .020), k=.014, mat='skin'); h.ball((.056, -.066, 1.684), (.024, .026, .017), k=.018, **M)
    h.chain([(.012, -.106, 1.722, .010), (.044, -.102, 1.725, .011), (.074, -.072, 1.722, .009)], k=.012, **M); h.ball((.037, -.116, 1.704), (.024, .016, .010), k=.008, cut=True, **M); h.ball((.037, -.082, 1.703), (.021, .021, .014), k=.002, **M)
    h.cone((0, -.104, 1.718), (0, -.130, 1.664), .0085, .0115, k=.010, mat='skin'); h.ball((.012, -.112, 1.660), (.0085, .013, .0085), k=.007, **M); h.ball((0, -.100, 1.632), (.036, .018, .022), k=.012, mat='skin')
    h.chain([(0, -.1155, 1.6345, .0052), (.024, -.106, 1.6315, .0030)], k=.004, **M); h.chain([(0, -.1150, 1.6235, .0062), (.022, -.106, 1.6255, .0032)], k=.004, **M); h.ball((0, -.122, 1.6295), (.030, .012, .0016), k=.0015, cut=True, mat='skin')
    h.ball((.088, .012, 1.690), (.010, .021, .032), rot(0, 14, -18), k=.006, **M); h.ball((.099, .004, 1.692), (.007, .010, .019), k=.004, cut=True, **M); h.xf = HX
    r = P_(o, 'hair', 'head', 3000, .0062, soft=.002); r.ball((0, .026, 1.768), (.094, .106, .092), k=.01, mat='hair'); r.ball((0, -.140, 1.712), (.084, .092, .066), k=.006, cut=True, mat='hair'); r.box((0, 0, 1.50), (1, 1, .150), k=.008, cut=True, mat='hair'); r.chain([(.086, -.022, 1.760, .016), (.087, -.024, 1.715, .012), (.084, -.030, 1.672, .003)], k=.006, mat='hair', mirror=True)
    rng = np.random.default_rng(8); T = lambda a, d, l, w=.022, b=(0, .15, -.15): tuft(r, a, d, l, w, bend=b, k=.006, mat='hair', mirror=a[0] > .004)
    for y, z, n, w, up, bk, l in ((-.078, 1.812, 4, .058, .80, -.75, .058), (-.060, 1.834, 5, .064, .95, -.40, .072), (-.035, 1.848, 6, .072, 1, .0, .078), (.0, 1.862, 5, .076, 1, .35, .080), (.045, 1.856, 5, .078, .9, .70, .078), (.085, 1.830, 5, .076, .55, 1, .076), (.112, 1.790, 5, .072, .15, 1, .070), (.120, 1.745, 5, .070, -.25, 1, .064), (.112, 1.700, 4, .064, -.7, .8, .060)):
        for i in range(n): x = w * i / (n - 1); T((x, y - .018 * (x / w) ** 2 * (1 if y > .03 else -1.6), z - .034 * (x / w) ** 2), (x * 9 + rng.normal(0, .10) * (i > 0), bk + rng.normal(0, .12), up + rng.normal(0, .1)), l * rng.uniform(.85, 1.2))
    for y, z in ((-.030, 1.800), (.010, 1.810), (.050, 1.795), (.0, 1.765), (.045, 1.750), (.080, 1.760), (.070, 1.710)): T((.088, y, z), (1, .15 + y * 5, .55 - (1.80 - z) * 9), .058)
    for i, x in enumerate((0, .020, .040, .058)): T((x, -.080 + x * .25, 1.808 - x * .10), (x * 2.5, -.55, -1), (.066, .056, .064, .052)[i], .014, (0, .5, -.2))          # 額に落ちる短い前髪
    r.xf = HX
    m = P_(o, 'flame', 'clav', 260, .0060, True); m.chain([(.27, -.06, 1.60, .040), (.275, -.06, 1.65, .032), (.262, -.05, 1.70, .018), (.285, -.05, 1.76, .001)], k=.01, mat='flame')               # 肩に寄りそう青い灯


def displace(part, P, N): return np.zeros(len(P))
def paint(part, P, N, C, noise): return coat(PALETTE, part, P, N, C, noise)


def coat(PAL, part, P, N, C, noise, wear=1.0):
    col, mix = H.mixer(PAL); k = lambda c: np.array(c) / 255; near = lambda n, t=.07: np.linalg.norm(C - col[n], axis=1) < t; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up, dn = ss(.3, .9, N[:, 2]), ss(.0, -.8, N[:, 2])
    if part == 'head':
        return facepaint(P, N, C, noise, mix)
    if part == 'hair': return H.hairpaint(P, N, C, noise, mix, (12, 11, 14), (92, 92, 104), None)
    if part == 'flame': return mix(C, col['flamel'], ss(1.68, 1.61, z))
    if part == 'blade':
        q = (np.c_[x, y, z] - O) @ R8; s = near('steel', .1); v = q[:, 2]; edge = np.maximum(ss(-.078, -.088, v + .004 * noise(P * 30)), ss(.120, .127, v)); body = mix(np.tile(col['iron'], (len(P), 1)) * .62, col['steeld'], .7 * ss(.50, .66, noise(P * 22))); E = mix(np.tile(col['steell'], (len(P), 1)), col['steeld'], .55 * ss(.52, .66, noise(P * [30, 8, 30])))
        E = mix(E, k((120, 30, 24)), .6 * wear * ss(.68, .74, noise(P * [9, 9, 9] + 5)) * ss(-.6, -.9, q[:, 1])); return np.where(s[:, None], mix(body, E, edge), mix(C, np.zeros(3), .3 * dn))
    s, g, l = near('steel', .1), near('gold', .1), near('leather', .1); C = mix(C, col['steeld'], (.60 * ss(.50, .66, noise(P * [20, 20, 7])) * .7 + .55 * dn + .45 * ss(.62, .70, noise(P * [40, 40, 14]))) * s); C = mix(C, col['steell'], .75 * up * s); C = mix(C, k((112, 34, 26)), .50 * wear * ss(.745, .77, noise(P * [30, 30, 12] + 11)) * s)
    C = mix(C, col['goldd'], (.6 * ss(.5, .64, noise(P * 15)) + .5 * dn) * g); C = mix(C, k((255, 236, 170)), .55 * up * g); C = mix(C, col['leatherd'], .6 * ss(.48, .62, noise(P * 16)) * l); return mix(C, col['clothd'], (.7 * ss(.48, .62, noise(P * [9, 9, 60])) + .4 * dn) * (part == 'scarf'))


def facepaint(P, N, C, noise, mix):
    """頭の色。位置は拡大前(face() と同じ数字)で書く"""
    c0, sc = np.array(HX[0]), HX[1]; Q = P if P[:, 2].max() < 1.90 and P[:, 2].min() < 1.45 else P; X, y, z = Q[:, 0], Q[:, 1], Q[:, 2]; x = np.abs(X); k = lambda c: np.array(c) / 255; f = ss(-.055, -.070, y); up, dn = ss(.3, .9, N[:, 2]), ss(-.1, -.8, N[:, 2])
    C = mix(C, k((128, 80, 58)), .55 * dn + .30 * ss(.50, .66, noise(P * 14))); C = mix(C, k((226, 172, 134)), .35 * up); C = mix(C, k((120, 74, 56)), .55 * ss(.030, .014, np.hypot((x - .040) / 1.5, z - 1.706)) * f); C = mix(C, k((104, 82, 74)), .38 * ss(1.655, 1.625, z) * ss(.10, .06, np.abs(z - 1.60)) * ss(-.02, -.05, y)); C = mix(C, k((150, 96, 72)), .45 * ss(.010, .004, np.abs(x - .040 - .5 * (1.665 - z))) * ss(1.675, 1.655, z) * ss(1.625, 1.640, z) * f)
    u = (x - .037) / .0185; zc = 1.7035 + .16 * (x - .037); hi, lo = .0062 * (1 - u ** 4).clip(0), .0046 * (1 - u ** 2).clip(0); hi = np.minimum(hi, .0042 + .10 * (x - .037)); v = z - zc; e = .0006; eye = ss(-e, e, hi - v) * ss(-e, e, v + lo) * (np.abs(u) < 1) * f
    C = mix(C, k((238, 232, 226)), eye); C = mix(C, k((84, 58, 42)), eye * ss(.0072, .0063, np.hypot(x - .0355, v - .0004))); C = mix(C, k((16, 12, 12)), eye * ss(.0030, .0022, np.hypot(x - .036, v - .0006))); C = mix(C, np.ones(3), eye * ss(.0011, .0005, np.hypot(X - np.sign(X) * .036 + .0020, v - .0022)))
    C = mix(C, k((24, 16, 16)), ss(.0022, .0010, np.abs(v - hi - .0008)) * (np.abs(u) < 1.08) * f); C = mix(C, k((70, 42, 34)), .7 * ss(.0014, .0006, np.abs(v + lo)) * (np.abs(u) < 1) * f)
    b = 1.7170 + .26 * (x - .014) - 2.6 * (x - .052).clip(0) ** 1.5; C = mix(C, k((26, 22, 24)), ss(.0066, .0048, np.abs(z - b) + .0030 * ss(.055, .080, x)) * ss(.008, .012, x) * ss(.070, .064, x) * f)                 # 太くつり上がったまゆ
    C = mix(C, k((120, 72, 54)), .55 * ss(.0030, .0012, np.abs(x - .0065)) * ss(1.728, 1.722, z) * ss(1.704, 1.710, z) * f); C = mix(C, k((150, 88, 74)), .8 * ss(.0085, .0060, np.abs(z - 1.629)) * ss(.029, .024, x) * f); C = mix(C, k((62, 34, 30)), ss(.0020, .0011, np.abs(z - 1.6295 + 1.8 * x ** 2)) * ss(.032, .029, x) * f); C = mix(C, k((60, 34, 28)), ss(.0042, .0028, np.hypot(x - .010, (z - 1.6555) * 1.6)) * ss(-.3, -.6, N[:, 2]) * f)
    C = mix(C, k((172, 92, 78)), .85 * ss(.0022, .0012, np.abs(X + .058 + .35 * (z - 1.665))) * ss(1.692, 1.686, z) * ss(1.632, 1.640, z) * f); return C


def detail(part, HP, HN, Scales, noise):
    r = {'head': .7, 'hair': .7, 'scarf': .9, 'under': .8, 'flame': .3, 'blade': .42}.get(part, .30)
    return lambda q: (noise(q * [34, 34, 6]) * .003 * (part == 'hair') + noise(q * 60) * .004 * (part == 'scarf') + noise(q * 26) * .003 * (part == 'blade') + noise(q * 40) * .0012, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['clothd'], .7 * ss(.50, .62, noise(np.c_[P[:, 0] * 16, v * 1.4, u * 0]))); return mix(c, np.array([104, 92, 84]) / 255, .55 * ss(.80, 1, v) + .25 * ss(.60, .72, noise(np.c_[P[:, 0] * 60, v * 4, u * 0]))), lambda q: noise(q * [18, 18, 7]) * .010 + noise(q * 70) * .002, np.full(len(P), .9)
