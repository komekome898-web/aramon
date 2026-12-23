"""黒衣の大剣使い(デュラハンのSSR)。傷だらけの銀の鎧に金の飾り、破れた黒い外套。身の丈ほどある片刃の鉄塊を持つ。
【覚醒】(guts_ssr_awake.py)も同じ骨と剣と外套を使う。顔の傷・束ねた黒髪・肩の青い灯・背に刻みのある片刃は、このゲームだけの形。"""
import numpy as np
import dullahan_v1 as B
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from dullahan_v1 import MOTION

NAME = 'guts_ssr'
CRISP = True
EXTRA = {'glow': .30, 'dim': .72, 'bound': 1.9}
PALETTE = {'skin': (188, 136, 102), 'steel': (120, 122, 130), 'steeld': (58, 58, 66), 'steell': (206, 208, 216), 'gold': (214, 172, 82), 'goldd': (118, 82, 30), 'black': (34, 32, 36), 'blackd': (14, 13, 17), 'leather': (92, 58, 40), 'leatherd': (48, 30, 24), 'cloth': (40, 39, 44), 'clothd': (22, 21, 26), 'hair': (36, 34, 38), 'fur': (150, 134, 116), 'grip': (150, 128, 104), 'iron': (62, 62, 68), 'flame': (90, 190, 255), 'flamel': (230, 250, 255), 'ember': (255, 60, 24)}
SHADE = (.44, .42, .46)
DX = -.125                                                            # 通常版で腕を内へ寄せる量
BONES_AWAKE = {**B.BONES, 'cape1': ('chest', (0, .16, 1.42), (0, .28, .96)), 'cape2': ('cape1', (0, .28, .96), (0, .42, .36))}
_in = lambda b: (b[0], (b[1][0] + DX, *b[1][1:]), (b[2][0] + DX, *b[2][1:]))
BONES = {**BONES_AWAKE, **{k: _in(BONES_AWAKE[k]) for k in ('armL', 'foreL', 'handL', 'toolL')}, 'clavL': ('chest', (.12, .02, 1.36), (.24, .02, 1.36))}
BONE_R = {**B.BONE_R, 'cape1': .3, 'cape2': .3}
TEXEL = {'head': 2.8, 'hair': 1.0, 'blade': 1.2, 'chest': 1.2, 'under': .7}
HX = ((0, .0, 1.53), 1.14)
O, R8 = np.array([.475, -.075, .655]), rot(8.4)
UARM = [(.27, .02, 1.36, .095), (.375, .025, 1.30, .100), (.415, .035, 1.16, .082), (.44, .04, 1.03, .062)]
FARM = [(.44, .04, 1.03, .066), (.458, .02, .93, .072), (.468, -.02, .76, .050)]
THIGH = [(.105, .02, .87, .125), (.145, .0, .70, .112), (.165, -.02, .52, .078)]
SHIN = [(.165, -.02, .50, .075), (.170, .02, .36, .082), (.175, .03, .14, .054)]
# 通常版は人の体つき(肩幅をせまく、腕と脚を細く)。上の数字は【覚醒】のもの
UARM_N = [(.18, .02, 1.37, .080), (.265, .025, 1.33, .076), (.295, .035, 1.17, .064), (.315, .04, 1.03, .050)]
FARM_N = [(.315, .04, 1.03, .052), (.333, .02, .93, .058), (.343, -.02, .76, .040)]
THIGH_N = [(.095, .02, .87, .108), (.130, .0, .70, .094), (.155, -.02, .52, .062)]
SHIN_N = [(.155, -.02, .50, .060), (.165, .025, .37, .070), (.175, .03, .14, .044)]
CUIR_N = [(1.43, .165, .115, .02), (1.36, .228, .158, .01), (1.27, .218, .166, .005), (1.15, .178, .142, .01), (1.04, .160, .128, .02)]
CUIR = [(1.43, .20, .13, .02), (1.36, .285, .185, .01), (1.26, .270, .195, .005), (1.14, .220, .165, .01), (1.04, .195, .150, .02)]


def P_(out, name, bone, tris, voxel=.0080, only=False, soft=.0016):
    p = Part(name, voxel=voxel, tris=tris, bone=bone, only=only); p.soft = soft; out.append(p); return p


def under(o, limbs=(UARM, FARM, THIGH, SHIN), w=1.0):
    """鎧の下の体(黒い布と革)"""
    u = P_(o, 'under', None, 1500, .0105); u.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    H.stack(u, [(z, a * w, b * w, y) for z, a, b, y in ((1.40, .21, .13, .02), (1.25, .24, .16, .01), (1.05, .175, .135, .02), (.92, .185, .145, .02), (.84, .17, .13, .02))], n=14, mat='black', k=.04); u.chain([(0, .02, 1.40, .10), (0, .03, 1.45, .055)], k=.03, mat='black')
    for l in limbs: u.chain(l, k=.02, mat='black', mirror=True)


def fists(o, mat, dx=0):
    h = P_(o, 'hand', 'hand', 520, .0066); h.ball((.473 + dx, -.050, .672), (.046, .054, .056), k=.02, mat=mat, mirror=True)
    for z in (.704, .678, .652, .628): h.chain([(.505 + dx, -.070, z, .017), (.500 + dx, -.108, z, .018), (.460 + dx, -.116, z, .016)], n=3, k=.006, mat=mat, mirror=True)


def blade(o, dx=0):
    """片刃の鉄塊。背はまっすぐで刻みがあり、刃の側だけ光る。先は背へ向けて斜めに切り落とした形"""
    at = lambda x, y, z: O + [dx, 0, 0] + R8 @ np.array([x, y, z]); e = P_(o, 'blade', 'tool', 1300, .0082, 'R')
    e.cone(at(0, .36, 0), at(0, -.16, 0), .021, .021, k=.002, mat='grip'); e.block(at(0, .385, 0), (.034, .034, .036), R8, chip=.5, seed=3, k=.004, mat='iron'); e.block(at(0, -.175, 0), (.040, .036, .100), R8, chip=.5, seed=4, k=.004, mat='iron')
    e.block(at(0, -.80, .0), (.027, .60, .135), R8, taper=(.9, 1), chip=.10, seed=5, k=.003, mat='steel'); e.box(at(0, -1.52, -.115), (.2, .30, .105), R8 @ rot(-38), k=.003, cut=True, mat='steell')
    for y in (-.42, -.56, -.70): e.box(at(0, y, .142), (.1, .024, .024), R8 @ rot(45), k=.002, cut=True, mat='iron')
    e.cone(at(-.045, -.235, 0), at(.045, -.235, 0), .062, .062, k=.002, mat='iron'); e.cone(at(-.052, -.235, 0), at(.052, -.235, 0), .020, .020, k=.002, mat='steel')
    for i in range(3): e.cone(at(0, .39, -.03), at(.012 * (i - 1), .42 + .02 * i, -.17), .010, .004, k=.004, mat='grip')


def sheets(w=.80):
    """肩から下がる破れた外套。隣り合う線の長さを変えて、すそをぎざぎざにする"""
    top = [(0, .15, 1.45), (.10, .15, 1.455), (.19, .13, 1.45), (.27, .10, 1.44), (.33, .05, 1.42), (.36, -.01, 1.39)]; bot = [(0, .50, .30), (.15, .52, .14), (.31, .48, .32), (.46, .46, .12), (.58, .38, .34), (.70, .28, .20)]
    if w: top, bot = [(x * w, y, z) for x, y, z in top], [(x * (w + .06), y, z) for x, y, z in bot]
    L = []
    for t, b in zip(top, bot): t, b = np.array(t), np.array(b); L.append([tuple(t), tuple(t + (b - t) * .33 + [0, .045, 0]), tuple(t + (b - t) * .68 + [0, .020, 0]), tuple(b)])
    return [dict(name='cape', mirror=True, a=L[i], b=L[i + 1], top=None, scallop=.20, sag=.05 * (-1) ** i, res=(5, 11), out='cloth', inn='clothd', facing=(0, 1, .2), bones=['chest', 'cape1', 'cape2']) for i in range(5)]


def scarf(o, w=1.0):
    s = P_(o, 'scarf', 'chest', 1000, .0090, soft=.003)
    for z, q, a in ((1.440, .215, 0), (1.485, .178, 8), (1.522, .145, -6)): s.chain([(q * w * np.cos(t), .01 + q * w * .85 * np.sin(t), z + .014 * np.sin(2 * t + a) - .03 * max(-np.sin(t), 0), .044 * w) for t in np.linspace(0, 2 * np.pi, 15)], n=2, k=.016, mat='cloth')
    s.cone((0, -.17 * w, 1.44), (.0, -.20 * w, 1.33), .06, .012, k=.03, mat='cloth')


def parts():
    o = []; under(o, (UARM_N, FARM_N, THIGH_N, SHIN_N), .86); fists(o, 'black', DX); scarf(o, .82); blade(o, DX)
    c = P_(o, 'chest', None, 1500, .0078); c.bones = ['chest', 'spine']; H.stack(c, CUIR_N, n=16, mat='steel', k=.02); c.ball((.080, -.078, 1.310), (.118, .080, .100), rot(0, 0, -8), k=.045, mat='steel', mirror=True); c.box((0, -.2, 1.02), (.3, .2, .035), rot(0, 28, 0), k=.004, cut=True, mat='black', mirror=True)
    for z in (1.195, 1.135, 1.080): c.chain([(0, -.152, z - .022, .006), (.085, -.134, z, .006), (.155, -.05, z + .02, .005)], k=.006, mat='steel', mirror=True)
    c.block((0, -.178, 1.30), (.024, .012, .028), rot(0, 45, 0), chip=.3, k=.002, mat='gold')
    p = P_(o, 'pauldron', 'clav', 700, .0074); p.ball((.262, .02, 1.360), (.092, .108, .088), rot(0, 16, 0), k=.004, mat='steel', mirror=True)
    for z, x, q in ((1.300, .283, .086), (1.255, .292, .080)): p.cone((x, .028, z), (x + .008, .030, z - .030), q, q * 1.03, k=.003, mat='steel', mirror=True)
    g = P_(o, 'bigpad', 'clav', 760, .0070, True); g.ball((.275, .01, 1.385), (.112, .126, .092), rot(0, 18, 0), k=.004, mat='steel'); g.ball((.284, .01, 1.345), (.122, .136, .022), rot(0, 24, 0), k=.004, mat='gold')          # 左肩だけ大きく、金の角が並ぶ
    for y, l in ((-.075, .085), (.0, .115), (.075, .085)): g.cone((.355, y, 1.395), (.355 + l, y * 1.3, 1.445 + l * .45), .022, .002, k=.008, mat='gold')
    a = P_(o, 'armplate', 'arm', 360, .0070); a.chain([(q[0], q[1], q[2], q[3] + .010) for q in UARM_N[1:3]], k=.01, mat='steel', mirror=True); a.cone((.302, .035, 1.12), (.308, .038, 1.095), .070, .070, k=.004, mat='leather', mirror=True)
    f = P_(o, 'gauntlet', 'fore', 640, .0070); f.chain([(.322, .035, 1.00, .064), (.335, .012, .90, .067), (.342, -.018, .78, .051)], k=.01, mat='steel', mirror=True); f.ball((.320, .062, 1.03), (.036, .034, .038), k=.01, mat='steel', mirror=True)
    for z, r in ((.965, .070), (.80, .059)): f.cone((.330 + (.955 - z) * .08, .022 - (.955 - z) * .22, z), (.332 + (.955 - z) * .08, .018 - (.955 - z) * .22, z - .014), r, r, k=.003, mat='leather', mirror=True)
    w = P_(o, 'waist', 'hips', 1000); w.cone((0, .02, 1.02), (0, .02, .985), .168, .170, k=.004, mat='leather'); w.block((0, -.155, 1.000), (.032, .012, .028), chip=.3, k=.002, mat='steel'); w.block((.190, .02, .945), (.034, .058, .056), chip=.3, seed=7, k=.006, mat='leather', mirror=True); w.block((.135, -.115, .955), (.032, .030, .046), rot(0, 0, 30), chip=.3, seed=8, k=.006, mat='leather', mirror=True)
    w.chain([(.0, -.125, .93, .060), (0, -.118, .85, .038)], k=.02, mat='leather')
    t = P_(o, 'thigh', 'thigh', 640); t.chain([(.112, .0, .82, .110), (.136, -.008, .68, .101), (.156, -.022, .57, .075)], k=.02, mat='steel', mirror=True); t.box((.0, .02, .84), (.055, .3, .12), rot(0, 8, 0), k=.006, cut=True, mat='black', mirror=True)
    s = P_(o, 'greave', 'shin', 1000); s.chain([(.156, -.020, .47, .070), (.166, .015, .37, .081), (.175, .028, .22, .060)], k=.02, mat='steel', mirror=True); s.block((.156, -.066, .52), (.048, .034, .044), chip=.4, seed=9, k=.012, mat='gold', mirror=True)
    for dx, l in ((0, .11), (.036, .075), (-.036, .075)): s.cone((.156 + dx, -.088, .52), (.156 + dx * 1.8, -.135, .54 + l * .75), .019, .002, k=.008, mat='gold', mirror=True)
    for i in range(10): q = i * np.pi / 5; s.cone((.175 + .044 * np.cos(q), .028 + .044 * np.sin(q), .235), (.175 + .076 * np.cos(q), .026 + .076 * np.sin(q), .12 - .02 * (i % 2)), .030, .006, k=.012, mat='fur', mirror=True)
    b = P_(o, 'boot', 'foot', 480); b.ball((.178, -.050, .058), (.058, .138, .056), k=.02, mat='steel', mirror=True); b.box((0, 0, -.06), (1, 1, .062), k=.004, cut=True, mat='blackd'); b.ball((.178, -.158, .048), (.046, .042, .040), k=.006, mat='gold', mirror=True); b.ball((.176, .03, .10), (.052, .058, .07), k=.02, mat='steel', mirror=True)
    face(o); return o


def face(o):
    """大人の男の頭。まっすぐ下りて細くなるほお、角ばったあご、低い眉、短く刈った逆立つ黒髪(大きさは HX で決める)"""
    h = P_(o, 'head', 'head', 2600, .0040, soft=.004); M = dict(mat='skin', mirror=True)
    h.ball((0, .022, 1.750), (.080, .102, .090), k=.02, mat='skin'); h.ball((0, -.024, 1.690), (.069, .080, .096), k=.03, mat='skin'); h.cone((0, .025, 1.46), (0, .008, 1.62), .060, .052, k=.02, mat='skin'); h.cone((.028, -.050, 1.47), (.054, .014, 1.622), .012, .012, k=.02, **M)
    h.cone((.052, .004, 1.642), (.018, -.076, 1.594), .015, .017, k=.036, **M); h.ball((.042, -.030, 1.652), (.022, .038, .036), k=.034, **M); h.ball((0, -.086, 1.592), (.026, .019, .018), k=.014, mat='skin'); h.ball((.047, -.064, 1.683), (.020, .021, .012), k=.016, **M)
    h.chain([(.008, -.094, 1.721, .008), (.032, -.088, 1.7235, .0075), (.050, -.068, 1.721, .006)], k=.022, **M); h.ball((.045, -.038, 1.722), (.024, .034, .034), k=.026, **M); h.ball((.034, -.111, 1.7045), (.019, .014, .0085), k=.010, cut=True, **M); h.ball((.034, -.0800, 1.704), (.018, .019, .012), k=.002, **M)
    h.cone((0, -.092, 1.720), (0, -.119, 1.667), .0078, .0100, k=.014, mat='skin'); h.ball((.0105, -.103, 1.661), (.0075, .014, .0078), k=.008, **M); h.ball((0, -.086, 1.632), (.034, .018, .024), k=.018, mat='skin'); h.ball((.036, -.062, 1.655), (.022, .022, .026), k=.022, **M)
    h.chain([(0, -.1035, 1.6335, .0036), (.024, -.0935, 1.6305, .0020)], k=.004, **M); h.chain([(0, -.1025, 1.6245, .0044), (.021, -.0935, 1.6260, .0024)], k=.004, **M)
    h.ball((.080, .014, 1.690), (.009, .020, .029), rot(0, 10, -14), k=.006, **M); h.ball((.090, .006, 1.692), (.006, .010, .017), k=.004, cut=True, **M); h.xf = HX
    r = P_(o, 'hair', 'head', 3800, .0052, soft=.0015); r.ball((0, .028, 1.764), (.0865, .102, .088), k=.01, mat='hair'); r.ball((0, .052, 1.690), (.073, .070, .064), k=.02, mat='hair'); r.ball((0, -.130, 1.700), (.074, .092, .062), k=.006, cut=True, mat='hair'); r.box((0, 0, 1.50), (1, 1, .165), rot(-20), k=.008, cut=True, mat='hair'); r.chain([(.078, -.024, 1.750, .013), (.079, -.022, 1.710, .009), (.077, -.024, 1.680, .002)], k=.006, mat='hair', mirror=True)
    rng = np.random.default_rng(8); c = np.array([0, .028, 1.764]); R = np.array([.084, .099, .088])
    for i in range(150):                                              # 頭の丸みに沿って、短い毛束を上と後ろへ立てる
        z = 1 - (i + .5) / 150 * 1.25; q = i * 2.39996; n = np.array([np.sqrt(max(0, 1 - z * z)) * np.cos(q), np.sqrt(max(0, 1 - z * z)) * np.sin(q), z])
        if n[0] < 0 or (n[1] < -.45 and z < .62): continue
        top = np.clip(z, 0, 1); d = n * (.60 + .30 * top) + [0, .45, .45 + .10 * top] + rng.normal(0, .10, 3); l = (.028 + .014 * top) * rng.uniform(.85, 1.25)
        tuft(r, c + n * R * .97, d, l, 0.0115 + .001 * top, bend=(0, .10, .05), k=.004, mat='hair', mirror=n[0] > .02)
    for i, (x, l) in enumerate(((.004, .066), (.014, .078), (.024, .064), (.036, .080), (.048, .068), (.060, .076))): tuft(r, (x, -.060 + x * x * 7, 1.812 - x * .22), (x * 1.6 + (-.12, .12)[i % 2], -.62, -1), l * 1.30, .0082, bend=(0, .66, -.3), k=.0025, mat='hair', mirror=True)          # 額に下りる細い前髪
    for a in np.linspace(0, 1.25, 6):                                 # えりあしの短い毛
        for z in (1.690, 1.672): tuft(r, (.056 * np.sin(a), .056 + .058 * np.cos(a), z), (.0 * np.sin(a), .1 * np.cos(a), -1), .020 + .007 * np.cos(a * 5), .011, bend=(0, .1, 0), k=.004, mat='hair', mirror=a > 0)
    r.xf = HX
    m = P_(o, 'flame', 'clav', 260, .0060, True); m.chain([(.205, -.05, 1.60, .036), (.210, -.05, 1.645, .029), (.198, -.04, 1.69, .016), (.220, -.04, 1.745, .001)], k=.01, mat='flame')               # 肩に寄りそう青い灯


def displace(part, P, N): return np.zeros(len(P))
def paint(part, P, N, C, noise): return coat(PALETTE, part, P, N, C, noise, dx=DX, clean=True)


def coat(PAL, part, P, N, C, noise, wear=1.0, dx=0, clean=False):
    col, mix = H.mixer(PAL); k = lambda c: np.array(c) / 255; near = lambda n, t=.07: np.linalg.norm(C - col[n], axis=1) < t; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up, dn = ss(.3, .9, N[:, 2]), ss(.0, -.8, N[:, 2])
    if part == 'head':
        return facepaint(P, N, C, noise, mix)
    if part == 'hair': return H.hairpaint(P, N, C, noise, mix, (12, 11, 14), (92, 92, 104), None)
    if part == 'flame': return mix(C, col['flamel'], ss(1.68, 1.61, z))
    if part == 'blade':
        q = (np.c_[x, y, z] - O - [dx, 0, 0]) @ R8; s = near('steel', .1); v = q[:, 2]; edge = np.maximum(ss(-.078, -.088, v + .004 * noise(P * 30)), ss(.120, .127, v)); body = mix(np.tile(col['iron'], (len(P), 1)) * .62, col['steeld'], .7 * ss(.50, .66, noise(P * 22))); E = mix(np.tile(col['steell'], (len(P), 1)), col['steeld'], .55 * ss(.52, .66, noise(P * [30, 8, 30])))
        E = mix(E, k((120, 30, 24)), .6 * wear * ss(.68, .74, noise(P * [9, 9, 9] + 5)) * ss(-.6, -.9, q[:, 1])); return np.where(s[:, None], mix(body, E, edge), mix(C, np.zeros(3), .3 * dn))
    if clean:                                                         # 磨いた銀に、細かい傷と返り血
        s = near('steel', .1); C = mix(C, np.array([112, 114, 122]) / 255, s); C = mix(C, k((166, 168, 176)), .8 * ss(-.1, .75, N[:, 2]) * s); C = mix(C, k((58, 58, 66)), (.60 * dn + .30 * ss(.52, .72, noise(P * 8)) + .22 * ss(.56, .74, noise(P * [70, 70, 26]))) * s); C = mix(C, k((78, 24, 22)), .70 * wear * ss(.58, .64, noise(P * 6 + 3)) * ss(.735, .77, noise(P * [44, 38, 24] + 11)) * s)
        s = s * 0
    else: s = near('steel', .1)
    g, l = near('gold', .1), near('leather', .1); C = mix(C, col['steeld'], (.60 * ss(.50, .66, noise(P * [20, 20, 7])) * .7 + .55 * dn + .45 * ss(.62, .70, noise(P * [40, 40, 14]))) * s); C = mix(C, col['steell'], .75 * up * s); C = mix(C, k((112, 34, 26)), .50 * wear * ss(.745, .77, noise(P * [30, 30, 12] + 11)) * s)
    C = mix(C, col['goldd'], (.6 * ss(.5, .64, noise(P * 15)) + .5 * dn) * g); C = mix(C, k((255, 236, 170)), .55 * up * g); C = mix(C, col['leatherd'], .6 * ss(.48, .62, noise(P * 16)) * l); return mix(C, col['clothd'], (.7 * ss(.48, .62, noise(P * [9, 9, 60])) + .4 * dn) * (part == 'scarf'))


def facepaint(P, N, C, noise, mix):
    """頭の色。位置は拡大前(face() と同じ数字)で書く"""
    X, y, z = P[:, 0], P[:, 1], P[:, 2]; x = np.abs(X); k = lambda c: np.array(c) / 255; f = ss(-.055, -.070, y); up, dn = ss(.3, .9, N[:, 2]), ss(-.1, -.8, N[:, 2])
    C = mix(C, k((118, 74, 54)), .55 * dn + .18 * ss(.50, .70, noise(P * 14))); C = mix(C, k((214, 160, 124)), .30 * up); C = mix(C, k((98, 60, 46)), .60 * ss(.028, .010, np.hypot((x - .036) / 1.5, z - 1.7075)) * f)
    C = mix(C, k((104, 80, 70)), .30 * ss(1.652, 1.625, z) * ss(-.0, -.05, y)); C = mix(C, k((130, 84, 62)), .22 * ss(.016, .004, np.abs(x - .046 + .35 * (1.665 - z))) * ss(1.680, 1.655, z) * ss(1.610, 1.635, z) * ss(-.02, -.05, y)); C = mix(C, k((134, 84, 64)), .16 * ss(.0040, .0014, np.abs(x - .017 - .45 * (1.662 - z))) * ss(1.664, 1.656, z) * ss(1.632, 1.642, z) * f)
    u = (x - .034) / .0168; zc = 1.7040 + .13 * (x - .034); hi, lo = .0056 * (1 - u ** 4).clip(0), .0040 * (1 - u ** 2).clip(0); hi = np.minimum(hi, .0042 + .09 * (x - .034)); v = z - zc; e = .0006; eye = ss(-e, e, hi - v) * ss(-e, e, v + lo) * (np.abs(u) < 1) * f
    C = mix(C, k((214, 206, 200)), eye); C = mix(C, k((58, 40, 32)), eye * ss(.0068, .0058, np.hypot(x - .0330, v - .0006))); C = mix(C, k((12, 9, 9)), eye * ss(.0032, .0024, np.hypot(x - .0330, v - .0006))); C = mix(C, np.ones(3), .9 * eye * ss(.0011, .0005, np.hypot(X - np.sign(X) * .033 + .0018, v - .0020)))
    C = mix(C, k((22, 14, 14)), ss(.0021, .0010, np.abs(v - hi - .0007)) * (np.abs(u) < 1.06) * f); C = mix(C, k((84, 50, 40)), .6 * ss(.0014, .0006, np.abs(v + lo)) * (np.abs(u) < 1) * f)
    t = ((x - .011) / .046).clip(0, 1); b = 1.7135 + .20 * (x - .011) - 3.2 * (x - .044).clip(0) ** 1.5; C = mix(C, k((24, 19, 20)), ss(.0010, -.0010, np.abs(z - b) - .0050 * (1 - t ** 2.2) ** .5 * ss(-.2, .15, t + .1)) * ss(.009, .012, x) * ss(.058, .055, x) * f)                 # 目のすぐ上の濃いまゆ
    C = mix(C, k((112, 68, 52)), .5 * 0 * ss(.0024, .0010, np.abs(x - .0050)) * ss(1.728, 1.722, z) * ss(1.706, 1.712, z) * f); C = mix(C, k((150, 92, 76)), .6 * ss(.0088, .0060, np.abs(z - 1.6285)) * ss(.028, .022, x) * f); C = mix(C, k((60, 32, 28)), ss(.0019, .0008, np.abs(z - 1.6292 + 1.6 * x ** 2)) * ss(.026, .020, x) * f); C = mix(C, k((56, 32, 27)), ss(.0034, .0022, np.hypot(x - .0085, (z - 1.6555) * 1.6)) * ss(-.3, -.6, N[:, 2]) * f)
    C = mix(C, k((160, 90, 76)), .7 * ss(.0018, .0009, np.abs(X + .050 + .35 * (z - 1.665))) * ss(1.690, 1.684, z) * ss(1.638, 1.646, z) * f); return C


def detail(part, HP, HN, Scales, noise):
    r = {'head': .7, 'hair': .7, 'scarf': .9, 'under': .8, 'flame': .3, 'blade': .42}.get(part, .30)
    return lambda q: (noise(q * [34, 34, 6]) * .003 * (part == 'hair') + noise(q * 60) * .004 * (part == 'scarf') + noise(q * 26) * .003 * (part == 'blade') + noise(q * 40) * .0012, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['clothd'], .7 * ss(.50, .62, noise(np.c_[P[:, 0] * 16, v * 1.4, u * 0]))); return mix(c, np.array([104, 92, 84]) / 255, .55 * ss(.80, 1, v) + .25 * ss(.60, .72, noise(np.c_[P[:, 0] * 60, v * 4, u * 0]))), lambda q: noise(q * [18, 18, 7]) * .010 + noise(q * 70) * .002, np.full(len(P), .9)
