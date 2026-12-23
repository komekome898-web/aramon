"""キュービ(属性 fox)。九本の尾を持つ狐の子。ちょうちんを連れている。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'fox'
MOTION = 'kitsune'
EXTRA = {'bound': 1.75}
PALETTE = {'skin': (255, 230, 214), 'white': (250, 250, 252), 'shade': (182, 204, 236), 'hair': (40, 52, 96), 'haird': (20, 26, 54), 'purple': (92, 60, 172), 'purpled': (52, 30, 112), 'brown': (110, 68, 44), 'brownd': (62, 36, 28), 'orange': (252, 164, 76), 'cream': (252, 244, 228), 'leaf': (52, 164, 70), 'lamp': (255, 190, 60), 'lampd': (226, 92, 20), 'black': (38, 26, 24)}
SHADE = (.50, .42, .48)
BONES = {**H.BONES, **H.HAIR, 'ear1L': ('head', (.105, .02, 1.75), (.125, .02, 1.88)), 'ear2L': ('ear1L', (.125, .02, 1.88), (.135, .03, 2.02)),
         'cape1': ('hips', (0, .12, .88), (0, .44, 1.00)), 'cape2': ('cape1', (0, .44, 1.00), (0, .74, 1.22)), 'crest1': ('chest', (0, .02, 1.20), (.10, -.10, 1.60)), 'skirtL': ('hips', (.07, .0, .80), (.16, .0, .34))}
BONE_R = {**H.BONE_R, 'cape1': .4, 'cape2': .4, 'skirt': .16}
TEXEL = {'head': 2.0, 'tails': .8, 'lamp': 1.2, 'ears': 1.0}
# 尾: (外への角度, 上への角度, 長さ, 太さ)
TAILS = [(0, 66, .80, .135), (34, 40, .86, .130), (64, 58, .84, .125), (62, 14, .82, .125), (40, -14, .78, .120)]


def parts():
    b = Part('body', voxel=.0076, tris=2200); b.bones = H.BODY; H.body(b)
    b.chain(H.part_of(H.LEG, .10, .50, .008), k=.012, mat='brown', mirror=True); b.chain(H.part_of(H.ARM, .80, 1.04, .010), k=.012, mat='brown', mirror=True); b.ball((.412, -.055, .745), (.036, .046, .056), k=.02, mat='brown', mirror=True)
    for i in range(6):
        a = i * np.pi / 3; b.cone((.11 + .05 * np.cos(a), -.008 + .05 * np.sin(a), .48), (.108 + .062 * np.cos(a), -.008 + .062 * np.sin(a), .545), .020, .003, k=.008, mat='brown', mirror=True)
    g = Part('geta', voxel=.0075, tris=420, bone='foot'); g.box((.121, -.02, .030), (.052, .110, .032), round=.016, k=.004, mat='purple', mirror=True); g.box((.121, .055, .012), (.05, .02, .02), k=.004, mat='purple', mirror=True); g.chain([(.080, -.02, .075, .014), (.122, -.055, .098, .016), (.166, -.02, .075, .014)], n=5, k=.004, mat='black', mirror=True); g.cone((.120, .028, .105), (.120, .030, .135), .048, .048, k=.006, mat='black', mirror=True)
    d = Part('dress', voxel=.0090, tris=2600, soft=.004); d.bones = ['hips', 'spine', 'chest', 'skirt', 'clav']
    d.chain(H.fat(H.TORSO, .016), k=.03, mat='white'); d.chain([(0, .02, .90, .115), (0, .02, .72, .185), (0, .03, .50, .262)], k=.05, mat='white'); d.cone((.05, .02, 1.215), (.14, .02, 1.20), .060, .056, k=.03, mat='white', mirror=True)
    H.fringe_ring(d, .52, .235, .20, 'white', n=9, rad=.042, out=.18, k=.03, seed=3); d.chain([(0, .02, .74, .15), (0, .02, .56, .225), (0, .03, .22, .36)], k=.006, cut=True, mat='shade'); d.cone((0, -.18, .74), (0, -.34, .26), .008, .115, k=.008, cut=True, mat='shade')
    d.chain([(0, .0, 1.09, .128), (0, .0, 1.15, .126)], k=.006, mat='purple'); H.fringe_ring(d, 1.09, .122, .055, 'purple', n=6, rad=.026, out=.0, k=.006, seed=5, y0=.0)
    d.chain([(.0, -.095, 1.265, .012), (.055, -.06, 1.29, .014), (.075, .02, 1.30, .012)], k=.012, mat='white', mirror=True)
    h = Part('head', voxel=.0062, tris=760, bone='head'); H.head(h)
    r = Part('hair', voxel=.0088, tris=2700); r.bones = ['head', 'hair1', 'hair2']; H.hair(r, back=.80, side=.98, fringe=1.575, n=7, flare=.045)
    e = Part('ears', voxel=.0068, tris=700); e.bones = ['ear1', 'ear2']
    e.chain([(.110, .03, 1.745, .062), (.125, .03, 1.85, .055), (.133, .035, 1.95, .032), (.136, .04, 2.05, .003)], k=.01, mat='orange', mirror=True); e.ball((.112, -.045, 1.845), (.034, .040, .105), rot(0, 4, 0), k=.010, cut=True, mat='white', mirror=True); tuft(e, (.095, -.02, 1.775), (.2, -.3, 1), .10, .024, k=.012, mat='white', mirror=True); tuft(e, (.150, .0, 1.765), (.5, -.2, .4), .07, .022, k=.012, mat='white', mirror=True)
    q = Part('leafy', voxel=.0050, tris=140, bone='head', only=True); q.ball((.02, -.10, 1.815), (.062, .040, .012), rot(18, -28, 20), k=.002, mat='leaf')
    t = Part('tails', voxel=.0125, tris=3000); t.bones = ['cape1', 'cape2']
    for az, el, L, R in TAILS:
        a, l = np.radians(az), np.radians(el); u = np.array([np.sin(a) * np.cos(l), np.cos(a) * np.cos(l), np.sin(l)]); p0 = np.array([0, .10, .88]); bend = np.array([0, .10, .10])
        pt = [(*(p0 + u * L * s + bend * s * s), R * k) for s, k in ((0, .28), (.22, .62), (.48, 1.0), (.74, .88), (.92, .42), (1.04, .02))]; t.chain(pt, n=5, k=.02, mat='cream', mirror=az > 0)
        for j in range(5):                   # 先の毛束
            w = np.array([np.cos(j * 1.26), 0, np.sin(j * 1.26)]); c = p0 + u * L * .74 + bend * .55; tuft(t, c + w * R * .55, u * 1.2 + w * .45, L * .30, R * .34, bend=(0, 0, .1), k=.03, mat='cream', mirror=az > 0)
    m = Part('lamp', voxel=.0068, tris=900, bone='crest1', only='R'); c = np.array([.56, -.10, 1.38])
    m.ball(c, (.110, .110, .122), k=.002, mat='lamp')
    for z in (-.075, -.04, 0, .04, .075): m.ball(c + [0, 0, z], (.113 * np.sqrt(1 - (z / .125) ** 2),) * 2 + (.007,), k=.006, mat='lamp')
    m.cone(c + [0, 0, .115], c + [0, 0, .150], .060, .060, k=.004, mat='black'); m.cone(c + [0, 0, .150], c + [0, 0, .180], .040, .036, k=.004, mat='black'); m.cone(c - [0, 0, .115], c - [0, 0, .140], .056, .052, k=.004, mat='black')
    m.chain([(*(c + [0, 0, .18]), .014), (*(c + [-.06, .0, .25]), .020), (*(c + [-.15, .01, .22]), .030), (*(c + [-.18, .01, .10]), .034), (*(c + [-.175, .01, -.02]), .004)], n=6, k=.01, mat='purple'); m.chain([(*(c - [0, 0, .14]), .006), (*(c - [0, 0, .20]), .006), (*(c - [0, 0, .24]), .030), (*(c - [0, 0, .31]), .003)], n=5, k=.006, mat='cream')
    return [b, g, d, h, r, e, q, t, m]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head': C = H.face(P, C, (112, 104, 206), (38, 34, 104), (26, 24, 50), mix, tilt=.18, h=.046, smile=-.4, blush=(255, 128, 110), browtilt=.12)
    elif part == 'hair': C = mix(C, col['haird'], .7 * ss(.42, .8, noise(P * [18, 18, 2.2]))); C = H.shine(P, C, mix, (150, 170, 226))
    elif part == 'dress':
        w = C.min(1) > .9; C = mix(C, col['shade'], (.7 * ss(.62, .36, z + .08 * noise(P * 8)) + .3 * ss(.5, .85, noise(P * [12, 12, 3]))) * w); C = mix(C, col['white'], .9 * ss(.010, .004, np.abs(z - 1.128 - .012 * np.sin(np.arctan2(P[:, 0], y) * 10))) * ~w)
    elif part == 'body': C = mix(C, col['brownd'], .5 * ss(.5, .8, noise(P * [30, 30, 7])) * (C[:, 0] < .6))
    elif part == 'ears': C = mix(C, col['black'], ss(1.86, 1.96, z + .02 * noise(P * 30)) * (C[:, 2] < .7)); C = mix(C, col['cream'], .8 * ss(1.80, 1.75, z))
    elif part == 'tails':
        d = np.linalg.norm(P - [0, .10, .88], axis=1) + .10 * (noise(P * [14, 14, 14]) - .5) + .05 * (noise(P * 34) - .5); C = mix(C, col['orange'], ss(.12, .20, d) * ss(.54, .45, d)); C = mix(C, np.array([206, 196, 178]) / 255, .4 * ss(.5, .85, noise(P * 11)))
    elif part == 'lamp':
        c = np.array([.56, -.10, 1.38]); L = (C[:, 0] > .9) & (C[:, 2] < .5); q = P - c; C = mix(C, np.array([255, 232, 130]) / 255, .7 * ss(.7, 1.0, -N[:, 1]) * L); C = mix(C, col['lampd'], .55 * ss(.6, .1, np.abs(N[:, 1])) * L)
        ex = np.abs(q[:, 0]); f = ss(-.05, -.07, q[:, 1]) * L; ey = ss(.008, .004, np.abs(q[:, 2] - .030 - .010 * np.cos((ex - .040) * 90))) * ss(.026, .020, np.abs(ex - .040)); mo = ss(.010, .004, np.abs(q[:, 2] + .040 - 10 * ex ** 2)) * ss(.052, .044, ex); C = mix(C, col['black'], np.maximum(ey, mo) * f)
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': return (*H.strands(q, noise), np.full(len(q), .38))
        if part in ('tails', 'ears'): g = noise(q * [34, 20, 20]); return g * .008 + noise(q * [90, 40, 60]) * .002, .72 + .28 * g, .5 * g + .3, np.full(len(q), .72)
        g = noise(q * [24, 24, 6]) * (part == 'dress'); return g * .007 + noise(q * 60) * .0006 * (part != 'head'), .8 + .2 * g if part == 'dress' else np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'head': .5, 'lamp': .35, 'geta': .3}.get(part, .7))
    return f
