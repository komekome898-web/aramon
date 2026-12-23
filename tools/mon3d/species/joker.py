"""ジョーカー(属性 joker)。笑う仮面の死神。浮かぶ法衣と大鎌。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'joker'
MOTION = 'reaper'
EXTRA = {'bound': 1.75}
PALETTE = {'skin': (72, 56, 148), 'dark': (36, 28, 84), 'light': (116, 96, 200), 'red': (206, 22, 40), 'redd': (120, 8, 26), 'gold': (252, 212, 126), 'goldd': (186, 128, 48), 'face': (226, 212, 246), 'glove': (226, 230, 246), 'gem': (240, 14, 30), 'black': (22, 16, 34), 'steel': (196, 206, 228), 'pole': (54, 58, 84)}
SHADE = (.36, .30, .50)
BONES = {
    'hips':  (None, (0, .02, .82), (0, .02, .96)), 'spine': ('hips', (0, .02, .96), (0, .02, 1.12)), 'chest': ('spine', (0, .02, 1.12), (0, .02, 1.42)), 'neck': ('chest', (0, .02, 1.44), (0, .0, 1.52)), 'head': ('neck', (0, -.0, 1.52), (0, -.02, 1.84)),
    'cape1': ('hips', (0, .04, .80), (0, .06, .46)), 'cape2': ('cape1', (0, .06, .46), (0, .08, .10)),
    'clavL': ('chest', (.16, .02, 1.36), (.32, .02, 1.34)), 'armL': ('clavL', (.34, .02, 1.32), (.50, .04, 1.04)), 'foreL': ('armL', (.50, .04, 1.04), (.64, -.08, .80)), 'handL': ('foreL', (.65, -.09, .78), (.68, -.12, .68)), 'toolL': ('handL', (.685, -.135, .725), (.685, -.135, 1.9)),
}
BONE_R = {'hips': .3, 'spine': .25, 'chest': .3, 'neck': .12, 'head': .2, 'cape1': .4, 'cape2': .4, 'clav': .18, 'arm': .15, 'fore': .17, 'hand': .1, 'tool': .1}
TEXEL = {'head': 1.9, 'collar': 1.1, 'robe': 1.0, 'under': .5, 'scythe': .9}


def parts():
    r = Part('robe', voxel=.0115, tris=3000); r.bones = ['hips', 'spine', 'chest', 'cape1', 'cape2']
    r.chain([(0, .02, 1.40, .17), (0, .02, 1.16, .245), (0, .03, .84, .30), (0, .05, .44, .43), (0, .08, .06, .60)], n=5, k=.03)
    for a in range(12):              # 縦に流れるひだ
        t = np.radians(a * 15 - 82); r.cone((.20 * np.cos(t), .02 + .20 * np.sin(t), 1.18), (.60 * np.cos(t), .08 + .60 * np.sin(t), .06), .020, .058, k=.05, mirror=True)
    r.chain([(0, .02, 1.02, .20), (0, .03, .84, .262), (0, .05, .44, .388), (0, .08, .04, .556)], n=5, k=.01, cut=True, mat='red')
    r.cone((0, -.24, 1.26), (0, -.52, .0), .07, .30, k=.010, cut=True, mat='gold'); r.box((0, 0, -.49), (1, 1, .60), k=.006, cut=True, mat='redd')
    u = Part('under', voxel=.0140, tris=520); u.bones = ['spine', 'hips', 'cape1']; u.chain([(0, .03, 1.18, .19), (0, .03, .84, .235), (0, .05, .52, .315), (0, .06, .34, .355)], k=.02, mat='red'); u.box((0, 0, .15), (1, 1, .20), k=.01, cut=True, mat='redd')
    for a in range(5): u.cone((.05 + a * .05, -.16 + a * .02, 1.05), (.07 + a * .075, -.30 + a * .03, .36), .012, .035, k=.03, mat='red', mirror=True)
    s = Part('sleeve', voxel=.0105, tris=1500); s.bones = ['clav', 'arm', 'fore']
    s.chain([(.20, .02, 1.32, .125), (.36, .02, 1.29, .125), (.50, .04, 1.05, .130), (.60, -.03, .86, .185), (.635, -.07, .76, .215)], k=.03, mirror=True); s.cone((.60, .08, .86), (.63, .16, .56), .10, .030, k=.08, mirror=True)
    s.chain([(.585, -.02, .88, .09), (.625, -.06, .79, .165), (.66, -.09, .66, .235)], k=.01, cut=True, mat='red', mirror=True); s.cone((.60, .06, .80), (.65, .16, .52), .065, .02, k=.01, cut=True, mat='red', mirror=True)
    h = Part('hand', voxel=.0068, tris=700, bone='hand'); h.chain([(.60, -.05, .86, .044), (.645, -.09, .77, .042), (.665, -.11, .72, .050)], k=.02, mat='glove', mirror=True); h.ball((.668, -.112, .722), (.046, .052, .058), k=.02, mat='glove', mirror=True)
    for z in (.756, .732, .708, .686): h.chain([(.650, -.150, z, .017), (.685, -.172, z - .002, .018), (.718, -.150, z - .004, .016), (.716, -.118, z - .004, .013)], n=3, k=.006, mat='glove', mirror=True)
    c = Part('collar', voxel=.0085, tris=1300, bone='chest')
    c.cone((0, .02, 1.445), (0, .0, 1.335), .20, .43, k=.01, mat='gold'); c.cone((0, .03, 1.415), (0, .01, 1.26), .17, .42, k=.008, cut=True, mat='goldd'); c.block((0, -.405, 1.325), (.135, .040, .095), rot(-14), taper=(1.9, 1), chip=.4, seed=2, k=.012, mat='gold')
    c.ball((.395, .02, 1.335), (.10, .15, .045), rot(0, 18, 0), k=.03, mat='gold', mirror=True)
    c.cone((0, .035, 1.43), (0, .055, 1.625), .155, .215, k=.008, mat='gold'); c.cone((0, .03, 1.42), (0, .05, 1.67), .130, .198, k=.004, cut=True, mat='goldd'); c.box((0, -.17, 1.62), (.30, .16, .12), rot(14), k=.01, cut=True, mat='goldd')
    g = Part('gem', voxel=.0055, tris=260, bone='chest'); g.ball((0, -.455, 1.335), (.056, .034, .056), k=.002, mat='gem')
    for i in range(8):
        a = np.radians(i * 45 + 90)
        if np.cos(a) > -.01: g.cone((.040 * np.cos(a), -.440, 1.335 + .040 * np.sin(a)), (.098 * np.cos(a), -.455, 1.335 + .104 * np.sin(a)), .020, .001, k=.002, mat='black', mirror=np.cos(a) > .01)
    e = Part('head', voxel=.0062, tris=1100, bone='head')
    e.ball((0, .035, 1.700), (.158, .165, .178), k=.01, mat='dark'); e.cone((0, .03, 1.60), (0, .03, 1.46), .10, .09, k=.03, mat='dark')
    e.ball((0, -.030, 1.690), (.138, .140, .172), k=.004, mat='face'); e.ball((0, -.165, 1.668), (.024, .022, .024), k=.003, mat='gem'); e.ball((.070, -.128, 1.655), (.036, .026, .030), k=.03, mat='face', mirror=True)
    y = Part('scythe', voxel=.0078, tris=1500, bone='tool', only='R')
    y.cone((.685, -.135, .02), (.685, -.135, 1.86), .020, .020, k=.002, mat='pole'); y.cone((.685, -.135, .05), (.685, -.135, .0), .026, .004, k=.004, mat='gold')
    for z in (1.70, 1.745, 1.79): y.cone((.685, -.135, z), (.685, -.135, z + .02), .034, .034, k=.004, mat='pole')
    # 大きな刃: 上から頭の上を越えて内側へ弧を描く。厚みは y だけ薄い
    line = np.array([(.66, 1.80, .070), (.50, 1.96, .098), (.28, 2.07, .092), (.02, 2.10, .070), (-.22, 2.05, .040), (-.40, 1.95, .004)]); q = np.array([np.interp(np.linspace(0, 5, 34), range(6), line[:, i]) for i in range(3)]).T
    for i, (x, z, w) in enumerate(q):
        a = np.degrees(np.arctan2(*(q[min(i + 1, 33)] - q[max(i - 1, 0)])[[1, 0]])); y.ball((x, -.135, z), (max(w * .75, .012), max(.017 * min(1, w / .05), .005), max(w, .006)), rot(0, -a, 0), k=.012, mat='steel')
    y.chain([(.70, -.135, 1.77, .030), (.82, -.135, 1.78, .034), (.92, -.135, 1.86, .020), (.98, -.135, 1.98, .002)], k=.008, mat='steel'); y.chain([(.70, -.135, 1.74, .024), (.80, -.135, 1.70, .026), (.88, -.135, 1.62, .002)], k=.008, mat='steel'); y.chain([(.67, -.135, 1.74, .024), (.58, -.135, 1.70, .024), (.50, -.135, 1.62, .002)], k=.008, mat='steel')
    return [r, u, s, h, c, g, e, y]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    blue = C[:, 2] > np.maximum(C[:, 0] * 1.5, .35)
    if part in ('robe', 'sleeve'):
        C = mix(C, col['dark'], (.55 * ss(.45, .8, noise(P * [9, 9, 2])) + .3 * ss(1.2, .3, z)) * blue); C = mix(C, col['light'], .40 * ss(.55, .85, noise(P * [12, 12, 2.5] + 4)) * blue)
        if part == 'robe':
            a = np.arctan2(P[:, 0], y); h = z - .012; f = lambda c, w: ss(w, w * .6, np.abs(h - c))
            st = np.maximum(f(.165, .007), f(.268, .007)); orn = f(.216, .036) * ss(.35, .25, np.abs(((a * 5.1) % 1) - .5)) * ss(.45, .55, noise(np.c_[np.abs(((a * 5.1) % 1) - .5) * 22, h * 60, h * 0]))
            C = mix(C, col['gold'], np.maximum(st, orn) * blue)
        else:
            d = np.linalg.norm((P * [1, 1, 1] - [.60, -.03, .86]) @ np.array([[.32], [-.36], [-.88]]), axis=1) * np.sign(((P - [.60, -.03, .86]) @ [.32, -.36, -.88])); C = mix(C, col['gold'], np.maximum(ss(.006, .003, np.abs(d - .075)), ss(.006, .003, np.abs(d - .050))) * blue * (x > .4))
        red = (C[:, 0] > .5) & (C[:, 2] < .3) & ~blue; C = mix(C, col['redd'], .7 * ss(.4, .8, noise(P * [10, 10, 2])) * red)
    elif part == 'under': C = mix(C, col['redd'], .75 * ss(.4, .7, noise(P * [12, 12, 1.5])))
    elif part == 'collar':
        r = np.hypot(P[:, 0], y); C = mix(C, col['goldd'], .8 * ss(.008, .003, np.abs(r - .30)) * (z < 1.44) + .5 * ss(.5, .85, noise(P * 7)) + .7 * ss(.012, .004, np.abs(np.sin(np.arctan2(x, -y) * 5)) * .05) * 0 * (z < 1.43) * (r > .22))
        C = mix(C, np.array([255, 244, 196]) / 255, .5 * ss(.5, 1, N[:, 2]))
    elif part == 'head':
        fr = (y < -.03) & (C[:, 0] > .6)
        eye = ss(.0075, .0045, np.abs(z - (1.712 - 6 * (x - .062) ** 2))) * ss(.036, .030, np.abs(x - .062)); lash = ss(.005, .003, np.abs(x - .062)) * ss(.036, .030, np.abs(z - 1.705))
        gold = ss(.008, .005, np.abs(z - (1.755 - 9 * (x - .066) ** 2))) * ss(.034, .030, np.abs(x - .066)); m = 1.590 + 3.4 * x ** 2; mouth = ss(.0062, .0035, np.abs(z - m)) * ss(.092, .086, x); teeth = ss(.004, .002, np.abs((x * 38) % 1 - .5) / 38) * ss(.014, .010, np.abs(z - m)) * ss(.08, .07, x)
        cr = np.maximum(ss(.004, .002, np.abs(P[:, 0] - .066)) * ss(.030, .026, np.abs(z - 1.800)), ss(.004, .002, np.abs(z - 1.805)) * ss(.016, .012, np.abs(P[:, 0] - .066)))
        C = mix(C, col['black'], np.maximum.reduce([eye, lash * .8, mouth, teeth * .7]) * fr); C = mix(C, col['goldd'], gold * fr); C = mix(C, col['skin'], cr * fr); C = mix(C, np.array([232, 130, 170]) / 255, .4 * ss(.030, .008, np.hypot(x - .095, z - 1.640)) * fr)
    elif part == 'scythe': C = mix(C, np.array([112, 122, 158]) / 255, (.55 * ss(.4, .8, noise(P * [5, 5, 26]))) * (C[:, 0] > .5))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'robe': .72, 'under': .72, 'sleeve': .72, 'collar': .28, 'gem': .10, 'scythe': .22, 'head': .45}.get(part, .6)

    def f(q):
        if part in ('robe', 'under', 'sleeve'): g = noise(q * [16, 16, 3.5]); return g * .012 + noise(q * 120) * .0007, .7 + .3 * g, g, np.full(len(q), r)
        s = noise(q * [16, 16, 70]); return s * .0008 * (part != 'gem'), np.ones(len(q)), noise(q * 9), np.full(len(q), r) + .12 * s * (part in ('collar', 'scythe'))
    return f
