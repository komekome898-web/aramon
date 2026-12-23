"""プラント(属性 leaf)。笑う球根と3輪の花。根で歩く。"""
import numpy as np
from sculpt import Part, rot, tuft, feather, smoothstep as ss

NAME = 'leaf'
MOTION = 'plant'
PALETTE = {'skin': (248, 244, 226), 'sand': (206, 196, 158), 'green': (104, 190, 64), 'greend': (44, 128, 70), 'greenl': (176, 226, 104), 'root': (112, 90, 52), 'rootd': (62, 50, 34), 'mouth': (150, 28, 44), 'tongue': (236, 92, 96),
           'red': (236, 40, 78), 'white': (255, 250, 246), 'gold': (250, 188, 52), 'fout': (255, 246, 244), 'finn': (240, 120, 132), 'lout': (72, 172, 82), 'linn': (120, 200, 90)}
SHADE = (.52, .46, .34)
BONES = {
    'hips':    (None,   (0, .0, .34), (0, .0, .62)),
    'spine':   ('hips', (0, .0, .62), (0, .0, .92)),
    'jaw':     ('hips', (0, -.24, .46), (0, -.36, .42)),
    'crest1':  ('spine', (0, .0, .94), (0, .02, 1.24)), 'crest2': ('crest1', (0, .02, 1.24), (0, -.02, 1.60)),
    'ear1L':   ('spine', (.08, .0, .90), (.38, .03, 1.02)), 'ear2L': ('ear1L', (.38, .03, 1.02), (.64, -.02, 1.22)),
    'armL':    ('spine', (.10, .05, .86), (.56, .10, .86)), 'foreL': ('armL', (.56, .10, .86), (1.10, .06, .82)),
    'thighL':  ('hips', (.14, .10, .26), (.31, .16, .22)), 'shinL': ('thighL', (.31, .16, .22), (.40, .20, .05)), 'footL': ('shinL', (.40, .20, .05), (.56, .24, .03)),
    'fthighL': ('hips', (.14, -.10, .26), (.28, -.19, .22)), 'fshinL': ('fthighL', (.28, -.19, .22), (.36, -.26, .05)), 'ffootL': ('fshinL', (.36, -.26, .05), (.50, -.34, .03)),
}
BONE_R = {'hips': .3, 'spine': .16, 'jaw': .08, 'crest1': .06, 'crest2': .06, 'ear1': .06, 'ear2': .06, 'arm': .2, 'fore': .2, 'thigh': .07, 'shin': .05, 'foot': .05, 'fthigh': .07, 'fshin': .05, 'ffoot': .05}
TEXEL = {'bulb': 1.2, 'stalk': .6, 'root': .6, 'petal': .9, 'heart': 1.2, 'tongue': 1.}
F0, F1, FR0, FR1 = np.array([0, -.03, 1.60]), np.array([.66, -.03, 1.23]), .40, .35


def parts():
    b = Part('bulb', voxel=.0078, tris=1700); b.bones = ['hips', 'spine']
    b.ball((0, .0, .485), (.355, .345, .300), k=.04); b.cone((0, .0, .68), (0, .0, .86), .20, .115, k=.12)
    b.chain([(.20, -.325, .580, .012), (.12, -.355, .510, .046), (.0, -.365, .490, .066)], k=.02, cut=True, mat='mouth', mirror=True)
    for i in range(9):
        a = np.radians(-90 + i * 22.5); tuft(b, (.115 * np.cos(a), .115 * np.sin(a), .845), (np.cos(a) * .95, np.sin(a) * .95, -.62), .23, .060, bend=(0, 0, -.5), k=.016, mat='green', mirror=abs(np.cos(a)) > .01)
    b.ball((0, .0, .875), (.125, .125, .070), k=.03, mat='green')
    t = Part('tongue', voxel=.006, tris=90, bone='jaw'); t.ball((0, -.300, .452), (.095, .055, .040), k=.01, mat='tongue')
    s = Part('stalk', voxel=.0062, tris=800); s.bones = ['spine', 'crest1', 'crest2', 'ear1', 'ear2', 'arm']
    s.chain([(0, .0, .86, .052), (0, .02, 1.10, .038), (0, .035, 1.36, .032), (0, .015, 1.58, .036)], k=.01, mat='green')
    s.chain([(.05, .0, .87, .046), (.24, .03, .96, .034), (.44, .04, 1.05, .029), (.64, .015, 1.21, .034)], k=.02, mat='green', mirror=True)
    s.chain([(.06, .04, .86, .040), (.30, .09, .865, .026), (.56, .10, .86, .018), (.88, .09, .85, .010)], k=.02, mat='green', mirror=True)
    r = Part('root', voxel=.0060, tris=900); r.bones = ['hips', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot']
    r.chain([(.10, .08, .28, .085), (.22, .13, .26, .062), (.33, .17, .19, .046), (.39, .20, .075, .036), (.47, .22, .030, .026), (.58, .25, .045, .006)], k=.02, mat='root', mirror=True)
    r.chain([(.10, -.08, .28, .085), (.20, -.15, .26, .062), (.29, -.20, .19, .046), (.35, -.255, .075, .036), (.43, -.30, .030, .026), (.52, -.35, .045, .006)], k=.02, mat='root', mirror=True)
    r.chain([(.38, .20, .08, .024), (.40, .28, .03, .016), (.44, .36, .04, .004)], k=.012, mat='root', mirror=True); r.chain([(.34, -.25, .08, .024), (.32, -.33, .03, .016), (.33, -.42, .04, .004)], k=.012, mat='root', mirror=True)
    h = Part('heart', voxel=.0055, tris=420); h.bones = ['crest2', 'ear2']
    for c, k in ((F0, 1), (F1, .88)):
        m = c[0] > 0; h.ball(c + [0, -.012, 0], (.050 * k, .035, .050 * k), k=.01, mat='gold', mirror=m)
        for a in (90, 210, -30) if m else (90, -30): h.chain([(*(c + [0, -.03, 0]), .012), (*(c + [.05 * np.cos(np.radians(a)), -.10, .05 * np.sin(np.radians(a)) + .02]), .009), (*(c + [.07 * np.cos(np.radians(a)), -.125, .07 * np.sin(np.radians(a)) + .03]), .015)], n=3, k=.006, mat='gold', mirror=True)
        h.ball(c + [0, .030, 0], (.075 * k, .030, .075 * k), k=.02, mat='green', mirror=m)
    return [b, t, s, r, h]


def sheets():
    out = []

    def petal(c, a, ln, bone, half=False):
        a = np.radians(a); d = np.array([np.cos(a), -.16, np.sin(a)]); f = feather(c + d * .02, d, np.cross(d, [0, 1, 0]), ln, ln * .46, tip=.55)
        if half: f['a'] = [(0, q[1], q[2]) for q in f['a']]; f['b'] = [(abs(q[0]), q[1], q[2]) for q in f['b']]
        out.append(dict(name='petal', sag=.045, res=(5, 6), out='fout', inn='finn', facing=(0, -1, 0), bone=bone, half=half, **f))
    petal(F0, 90, FR0, 'crest2', True); petal(F0, -90, FR0, 'crest2', True); petal(F0, 4, FR0, 'crest2')
    for a in (100, 10, -80, 190): petal(F1, a, FR1, 'ear2')
    d = np.array([1.0, .04, -.05]); f = feather((.12, .07, .855), d, np.cross(d, [0, 1, .5]), 1.06, .175, tip=.6)
    out.append(dict(name='leafblade', sag=.05, res=(5, 9), out='lout', inn='linn', facing=(0, .5, 1), bones=['arm', 'fore'], **f))
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, z = np.abs(P[:, 0]), P[:, 2]
    if part == 'bulb':
        g = (C[:, 1] > C[:, 0] + .05); w = (C.min(1) > .6)
        C = mix(C, col['sand'], .75 * ss(.36, .20, z) * w); C = mix(C, np.array([250, 196, 196]) / 255, .6 * ss(.10, .03, np.sqrt((x - .24) ** 2 + (z - .52) ** 2)) * ss(-.1, -.2, P[:, 1]) * w)
        C = mix(C, col['greenl'], .6 * ss(.80, .72, z) * g)
    elif part == 'root': C = mix(C, col['rootd'], .7 * ss(.4, .7, noise(P * [30, 30, 9]))); C = mix(C, col['sand'], .6 * ss(.20, .28, z) * ss(.24, .14, x))
    elif part == 'stalk': C = mix(C, col['greend'], .45 * ss(.4, .8, noise(P * [40, 40, 7])))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'root': return lambda q: (noise(q * [70, 70, 18]) * .0050, .5 + .5 * noise(q * [70, 70, 18]), noise(q * 30), np.full(len(q), .8))
    return lambda q: (noise(q * [60, 60, 9]) * .0022 + noise(q * 90) * .0008, np.ones(len(q)), noise(q * [40, 40, 6]), np.full(len(q), .45))


def paint_sheet(name, side, P, UV, base, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2
    if name == 'petal':
        near = P[:, 0] < .16; up = near & (np.abs(P[:, 2] - F0[2]) > np.abs(P[:, 0]) * 1.1); m = np.where(up & (P[:, 2] > 1.1), u, m)
        c = np.tile(col['white'] if side == 'out' else col['finn'], (len(P), 1))
        c = mix(c, col['red'], ss(.50, .72, np.maximum(m, (v - .12) * 1.02) + .08 * noise(P * 14))); c = mix(c, col['finn'], .5 * ss(.10, .0, m) * (v < .6)); c = mix(c, col['gold'], .7 * ss(.16, .02, v))
        c = c * (.90 + .14 * noise(np.c_[u * 16, v * 3, u * 0]))[:, None]
        return c, lambda q: noise(q * 40) * .0014, np.full(len(P), .5)
    vein = np.abs(np.sin((v * 9 - m * 2.2) * np.pi)); c = np.tile(base, (len(P), 1)); c = mix(c, col['greend'], .55 * ss(.5, 1, m) + .3 * noise(P * 7)); c = mix(c, col['greenl'], .75 * ss(.10, .02, m) + .5 * ss(.14, .02, vein) + .35 * ss(.6, 1, v))
    return c, lambda q: noise(q * 22) * .0060, np.full(len(P), .5)
