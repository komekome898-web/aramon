"""疾風(ザンのSSR)。三本の角と緑の前髪、紺の忍び装束に赤い首巻きと小手・すね当て。腰に刀を二振り差す。"""
import numpy as np
import human as H
from sculpt import Part, Blade, rot, tuft, spline, smoothstep as ss

NAME = 'zan_ssr'
MOTION = 'biped'
CRISP = True
EXTRA = {'glow': .32, 'dim': .76, 'bound': 1.5}
PALETTE = {'skin': (112, 144, 184), 'navy': (34, 78, 164), 'navyd': (20, 44, 104), 'white': (244, 246, 250), 'red': (214, 34, 40), 'redd': (140, 14, 24), 'black': (44, 44, 48), 'gold': (222, 180, 96), 'wrap': (92, 58, 78), 'straw': (218, 172, 104), 'strawd': (150, 104, 54), 'green': (54, 158, 84), 'greenl': (110, 210, 120), 'metal': (186, 190, 196), 'grip': (110, 70, 48), 'saya': (30, 32, 38)}
SHADE = (.52, .48, .52)
BONES = {**H.BONES, 'cape1': ('chest', (0, .10, 1.28), (0, .30, .95)), 'cape2': ('cape1', (0, .30, .95), (0, .42, .55)), 'hair1': ('head', (0, .16, 1.70), (0, .26, 1.45))}
HEAD = ((0, .0, 1.34), .88); BONE_XF = {'head': HEAD, 'hair1': HEAD}
BONE_R = {**H.BONE_R, 'cape1': .3, 'cape2': .3}
TEXEL = {'head': 2.8, 'plate': 2.6, 'swords': .9}


def ring(p, z, rx, ry, r, mat, y=.0, k=.004, tilt=0, n=14, cx=0.0, mirror=True):
    a = np.radians(np.linspace(-90, 90, n)) if mirror and cx == 0 else np.radians(np.linspace(0, 360, n * 2))
    q = [(cx + rx * np.cos(t), y + ry * np.sin(t), z + tilt * np.sin(t), r) for t in a]; p.chain(q, n=1, k=k, mat=mat, mirror=mirror)


def ribbon(p, pts, w, h, mat, n=8, up=(0, 1, 0)):
    """布の帯: pts=(x,y,z,幅の倍率)"""
    q = spline(np.array(pts, float), n)
    for i in range(len(q) - 1): p.add(Blade(q[i][:3], q[i + 1][:3], w * q[i][3], w * q[i + 1][3], h, h, np.array(up, float)), k=.008, mat=mat)


def parts():
    b = Part('body', voxel=.0076, tris=1300); b.bones = H.BODY; b.soft = .002; H.body(b, w=1.05); b.chain(H.part_of(H.ARM, .80, 1.20, .012), k=.02, mirror=True)
    b.chain(H.part_of(H.ARM, .74, .86, .014), k=.012, mat='wrap', mirror=True); b.ball((.412, -.053, .745), (.034, .042, .052), k=.02, mat='wrap', mirror=True); b.chain(H.part_of(H.LEG, .10, .46, .010), k=.012, mat='wrap', mirror=True)
    d = Part('suit', voxel=.0082, tris=2900); d.soft = .003; d.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'thigh', 'shin']
    d.chain([(0, .02, .93, .112), (0, .014, 1.08, .130), (0, .02, 1.20, .118)], k=.04, mat='navy'); d.cone((.05, .02, 1.225), (.175, .02, 1.235), .070, .072, k=.03, mat='navy', mirror=True); d.cone((.165, .02, 1.24), (.265, .015, 1.215), .070, .066, k=.012, mat='navy', mirror=True); d.cone((.225, .017, 1.215), (.30, .012, 1.165), .050, .062, k=.004, cut=True, mat='navyd', mirror=True)     # そでなしの張った肩
    d.chain([(.075, .02, .84, .120), (.116, .01, .68, .124), (.124, .004, .54, .118), (.120, .004, .455, .080)], k=.04, mat='navy', mirror=True)          # ふくらんだ袴
    for x0, y0, x1, y1 in ((.21, -.08, .235, -.03), (.14, -.125, .15, -.11), (.06, -.10, .08, -.09)): d.chain([(x0 * .8, y0, .80, .012), (x0, y0 - .012, .66, .024), (x1, y1 - .06, .50, .016)], k=.03, mat='navy', mirror=True)
    ring(d, .900, .128, .124, .024, 'black', y=.02)
    r = Part('gear', voxel=.0072, tris=1900); r.soft = .002; r.bones = ['arm', 'fore', 'hand', 'thigh', 'shin', 'foot']
    q = H.part_of(H.ARM, .815, .965, .030); r.chain(q, k=.004, mat='red', mirror=True); s = H.part_of(H.LEG, .16, .43, .018); r.chain([(x, y - .022, z, w) for x, y, z, w in s], k=.004, mat='red', mirror=True)
    for z, w in ((.385, .072), (.185, .058)): ring(r, z, w, w, .011, 'black', y=.004, cx=.115); r.box((.115, -.070 if z > .3 else -.056, z), (.017, .008, .015), round=.003, k=.002, mat='gold', mirror=True)
    r.ball((.121, -.028, .062), (.053, .105, .050), k=.01, mat='white', mirror=True); r.ball((.092, -.118, .055), (.024, .032, .032), k=.008, mat='white', mirror=True)
    r.ball((.122, -.030, .018), (.070, .136, .020), k=.004, mat='straw', mirror=True); r.chain([(.070, .02, .060, .012), (.090, -.05, .110, .012), (.105, -.115, .070, .012)], n=4, k=.004, mat='straw', mirror=True); r.chain([(.172, .02, .060, .012), (.145, -.05, .110, .012), (.105, -.115, .070, .012)], n=4, k=.004, mat='straw', mirror=True); ring(r, .090, .056, .062, .011, 'straw', y=.018, cx=.121)
    h = Part('head', voxel=.0058, tris=900, bone='head'); H.face_shape(h, jaw=.92); h.items = [i for i in h.items]
    k = Part('skull', voxel=.0076, tris=900, bone='head'); k.ball((0, .010, 1.575), (.203, .203, .205), k=.02); k.box((0, -.55, 1.40), (1, .53, .185), k=.004, cut=True)
    k.chain([(0, .02, 1.72, .092), (0, .02, 1.84, .058), (0, .02, 1.98, .028), (0, .02, 2.10, .002)], n=4, k=.05); k.chain([(.115, .02, 1.66, .090), (.180, .02, 1.78, .060), (.232, .02, 1.90, .028), (.275, .02, 2.02, .002)], n=4, k=.05, mirror=True)
    ring(k, 1.600, .208, .208, .017, 'black', y=.008); ring(k, 1.578, .209, .209, .017, 'black', y=.008)
    p = Part('plate', voxel=.0050, tris=300, bone='head'); p.ball((0, .0, 1.590), (.232, .232, .232), k=.001, mat='metal'); p.ball((0, .0, 1.590), (.210, .210, .240), k=.001, cut=True, mat='metal'); p.box((0, -.22, 1.590), (.112, .15, .036), round=.004, k=.002, mat='metal'); p.items[-1] = p.items[-1]
    p.items = p.items[:0]; p.chain([(.0, -.222, 1.590, .034), (.05, -.216, 1.590, .034), (.098, -.198, 1.590, .034)], n=3, k=.002, mat='metal', mirror=True); p.ball((0, .0, 1.590), (.2175, .2175, .3), k=.002, cut=True, mat='metal')
    for a, b_ in (((0, -.40, 1.590), (.3, .175, .06)),): p.box(a, b_, k=.004, cut=True, mat='metal')
    n = Part('fronthair', voxel=.0072, tris=900, bone='head', only=True)                 # 右目へ流れる緑の前髪
    for a, d_, l, w in (((-.02, -.12, 1.74), (-.7, -.75, .25), .20, .050), ((-.05, -.15, 1.72), (-.8, -.45, -.35), .21, .050), ((-.09, -.16, 1.69), (-.55, -.25, -.85), .20, .044), ((.01, -.15, 1.73), (-.2, -.9, .5), .14, .042), ((.03, -.14, 1.73), (.5, -.7, .55), .15, .040), ((.0, -.10, 1.76), (.1, -.4, 1), .13, .040), ((-.05, -.10, 1.76), (-.6, -.3, .9), .15, .042), ((.02, -.20, 1.545), (-.12, -.12, -1), .070, .020)): tuft(n, a, d_, l, w, bend=(-.1, 0, -.5), k=.012, mat='green')
    m = Part('backhair', voxel=.0078, tris=560); m.bones = ['head', 'hair1']
    for a, d_, l, w in (((0, .20, 1.66), (0, 1, .2), .15, .046), ((.03, .21, 1.62), (.35, .7, -.6), .19, .046), ((0, .22, 1.60), (0, .5, -1), .28, .050), ((.04, .20, 1.56), (.3, .4, -1), .20, .040)): tuft(m, a, d_, l, w, k=.014, mat='green', mirror=a[0] > 0)
    c = Part('scarf', voxel=.0084, tris=1700); c.soft = .003; c.bones = ['chest', 'neck']
    for z, w, t in ((1.300, .118, .040), (1.262, .140, .040), (1.335, .098, .034)): ring(c, z, w, w * .95, t, 'red', y=.010, k=.012, tilt=.020)
    t = Part('scarftail', voxel=.0084, tris=1500, only=True); t.bones = ['cape1', 'cape2']
    ribbon(t, [(-.06, .12, 1.27, .5), (-.20, .20, 1.22, .9), (-.31, .26, 1.03, 1.1), (-.33, .30, .82, 1.2), (-.42, .34, .60, 1.2), (-.38, .38, .42, .5)], .058, .012, 'red'); ribbon(t, [(-.05, .13, 1.25, .5), (-.15, .22, 1.15, .9), (-.21, .30, .95, 1.0), (-.20, .34, .74, 1.1), (-.27, .38, .54, .5)], .054, .012, 'red')
    s = Part('swords', voxel=.0072, tris=1200, bone='hips', only=True); s.soft = .002
    for a, e in (((.06, -.200, 1.02), (.50, .10, .50)), ((.27, -.17, 1.00), (.10, .26, .74))):
        a, e = np.array(a), np.array(e); u = (e - a) / np.linalg.norm(e - a); g = a + u * .19; s.cone(a, g, .018, .018, k=.002, mat='grip'); s.cone(a - u * .012, a + u * .012, .021, .021, k=.002, mat='gold'); s.cone(g, g + u * .012, .044, .044, k=.002, mat='gold'); s.cone(g + u * .014, e, .023, .020, k=.002, mat='saya'); s.cone(e - u * .035, e + u * .006, .025, .023, k=.002, mat='gold')
    o = Part('belt', voxel=.0070, tris=460, bone='hips'); o.soft = .002; o.ball((0, -.122, .900), (.030, .022, .028), k=.006, mat='black')
    for x, z in ((.045, .70), (.012, .73)): o.chain([(x * .4, -.130, .885, .020), (x, -.150, .80, .024), (x * 1.6, -.160, z, .022)], n=4, k=.006, mat='black', mirror=True)
    for q in (h, k, p, n, m): q.xf = HEAD
    return [b, d, r, h, k, p, n, m, c, t, s, o]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        C = H.look(P, C, mix, (240, 30, 30), (130, 4, 10), lash=(18, 26, 50), x0=.084, z0=1.520, w=.054, top=.034, bot=.026, lean=.30, lid=(.016, .10), iw=.024, ih=.026, pupil=.34, hl=((-.3, .3, .24, .22),), th=.0060, wing=0, low=1.0, nose=None); return mix(C, col['navy'] * (.86 + .28 * noise(P * [30, 30, 9]))[:, None], ss(.0015, -.0015, z - (1.478 + .10 * x)))
    if part == 'skull': s = np.linalg.norm(C - col['skin'], axis=1) < .2; return mix(mix(C, k((160, 190, 222)), .6 * ss(.0, .8, N[:, 2]) * s), k((74, 98, 140)), .5 * ss(.2, .9, N[:, 1]) * s)
    if part == 'plate':
        C = mix(C, k((240, 243, 246)), .8 * ss(1.585, 1.618, z)); C = mix(C, k((120, 124, 132)), .7 * ss(.028, .032, np.abs(z - 1.590))); Z = z - 1.590; q = x / .017 + np.abs(Z) / .026; C = mix(C, k((34, 36, 42)), ss(1.04, .96, q) * ss(.28, .36, np.abs(q - .30) + .3 * (Z < 0))); C = mix(C, k((34, 36, 42)), ss(.0040, .0028, np.abs(np.abs(Z) - .55 * (x - .022) - .002)) * ss(.020, .022, x) * ss(.050, .047, x)); return mix(C, k((60, 62, 70)), ss(.0050, .0035, np.hypot(x - .092, Z)))      # 風切り羽の印
    if part in ('fronthair', 'backhair'): g = noise(P * [40, 40, 14]); return mix(mix(C, k((20, 96, 54)), .6 * ss(.54, .62, g) + .4 * ss(.0, -.8, N[:, 2])), col['greenl'], .7 * ss(.44, .36, g) * ss(-.1, .5, N[:, 2]))
    n = (C[:, 2] > .5) & (C[:, 0] < .25); r = (C[:, 0] > .7) & (C[:, 1] < .3)
    C = mix(C, col['navyd'], (.40 * ss(.50, .66, noise(P * [20, 20, 4])) + .10 * ss(.4, .7, noise(P * 130))) * n); C = mix(C, k((72, 124, 214)), .35 * ss(.46, .30, noise(P * [20, 20, 4])) * n); C = mix(C, col['redd'], .42 * ss(.52, .62, noise(P * [24, 24, 6])) * r); C = mix(C, k((246, 92, 84)), .3 * ss(.40, .30, noise(P * [24, 24, 6])) * r)
    if part == 'body': C = mix(C, col['navy'], ss(.62, .64, z) * ss(1.0, .98, z) * (x < .24))         # 袴のすき間から肌が見えないように
    if part == 'suit': e = .115 - .62 * (1.30 - z); C = mix(C, col['white'], ss(.013, .010, np.abs(x - np.maximum(e, 0))) * (y < 0) * ss(1.09, 1.10, z) * (x < .14))
    if part == 'gear': C = mix(C, k((250, 170, 150)), .8 * ss(.0030, .0016, np.abs(np.hypot(x - .115, 0) - .045)) * (np.sin(z * 520) > 0) * r * (y < 0) * (z < .5)); C = mix(C, col['strawd'], .8 * ss(.1, .7, np.sin((z + y * .9 + x) * 420)) * (np.linalg.norm(C - col['straw'], axis=1) < .12))
    if part == 'swords': C = mix(C, col['gold'], .8 * (np.sin((P[:, 0] - z) * 230) > .55) * (np.linalg.norm(C - col['grip'], axis=1) < .1)); C = mix(C, k((120, 124, 134)), .5 * ss(.6, .95, N[:, 2]) * (C.max(1) < .2))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'plate': .22, 'gear': .5, 'swords': .3, 'head': .6, 'skull': .5}.get(part, .8)
    return lambda q: (noise(q * [16, 16, 7]) * .006 * (part in ('suit', 'scarf', 'scarftail')) + noise(q * [40, 40, 12]) * .003 * (part in ('fronthair', 'backhair')), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))
