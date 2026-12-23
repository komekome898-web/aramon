"""スエゾー(属性 suezo)。大きな一つ目と1本足ではねる。"""
import numpy as np
from sculpt import Part, smoothstep as ss

NAME = 'suezo'
MOTION = 'hopper'
PALETTE = {'skin': (252, 204, 52), 'deep': (222, 128, 24), 'light': (255, 240, 130), 'mouth': (150, 22, 44), 'tongue': (240, 72, 138), 'white': (252, 250, 240), 'iris': (150, 138, 14), 'irisd': (62, 52, 4), 'irisl': (214, 208, 40), 'black': (24, 16, 4)}
SHADE = (.66, .40, .22)
C0 = np.array([0, 0, 1.26]); R0 = .74
BONES = {
    'hips':  (None,    (0, .02, .06), (0, .02, .30)),
    'spine': ('hips',  (0, .02, .30), (0, .02, .58)),
    'head':  ('spine', (0, .0, .62), (0, .0, 1.90)),
    'jaw':   ('head',  (0, -.30, .92), (0, -.66, .86)),
    'lid':   ('head',  (0, -.205, 1.36), (0, -.205, 1.80)),
}
BONE_R = {'hips': .18, 'spine': .20, 'head': .5, 'jaw': .1, 'lid': .1}
TEXEL = {'body': 1.0, 'eye': 1.5, 'lid': .7, 'tongue': .8}


def on(x, z, r=R0): return (x, -np.sqrt(max(r * r - x * x - (z - C0[2]) ** 2, 1e-4)), z)


def parts():
    b = Part('body', voxel=.0115, tris=4200); b.bones = ['hips', 'spine', 'head']
    b.ball(C0, (R0, R0 * .97, R0), k=.02)
    b.chain([(0, .02, .74, .26), (0, .02, .56, .165), (0, .02, .36, .140), (0, .02, .24, .150)], k=.10)
    b.ball((0, .01, .115), (.175, .185, .118), k=.035)
    b.ball((0, -.70, 1.36), (.60, .36, .335), k=.035, cut=True, mat='white')                      # 目の穴
    for x, z in ((.66, 1.19), (.60, 1.08)): pass
    b.chain([(*on(.62, 1.13), .030), (*on(.50, .965), .075), (*on(.30, .875), .112), (*on(0, .84), .128)], k=.03, cut=True, mat='mouth', mirror=True)
    b.chain([(*on(.70, 1.20, .745), .010), (*on(.665, 1.16, .76), .034), (*on(.60, 1.075, .765), .022)], k=.03, mirror=True)   # 口の端のふくらみ
    b.chain([(*on(.0, 1.735, .735), .040), (*on(.30, 1.685, .735), .038), (*on(.54, 1.53, .735), .028), (*on(.66, 1.38, .74), .012)], k=.05, mirror=True)   # まぶたの縁
    e = Part('eye', voxel=.0105, tris=1300, bone='head'); e.ball((0, -.205, 1.36), (.60, .480, .455), k=.001, mat='white')
    l = Part('lid', voxel=.0105, tris=700, bone='lid'); l.ball((0, -.205, 1.36), (.632, .522, .497), k=.001); l.box((0, -.205, .93), (.8, .8, .66), k=.02, cut=True)
    t = Part('tongue', voxel=.009, tris=320, bone='jaw'); t.ball((.10, -.44, .840), (.17, .155, .070), k=.06, mat='tongue', mirror=True)
    return [b, e, l, t]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('body', 'lid'):
        k = (C[:, 1] > .6) & (C[:, 2] < .5)
        C = mix(C, col['deep'], .85 * ss(1.15, .45, z + .10 * noise(P * 3)) * k); C = mix(C, col['light'], .75 * ss(.1, .85, N[:, 2]) * k)
        C = mix(C, col['deep'], .28 * ss(.62, .80, noise(P * 4.5 + 2)) * k)
        C = mix(C, col['deep'], .5 * ss(.26, .23, z) * ss(.20, .23, z) * k)
    elif part == 'eye':
        r = np.sqrt(x ** 2 + (z - 1.35) ** 2); a = np.arctan2(z - 1.35, P[:, 0])
        iris = ss(.300, .288, r); ray = noise(np.c_[np.cos(a) * 9, np.sin(a) * 9, r * 9])
        c = mix(np.tile(col['irisd'], (len(P), 1)), col['irisl'], ss(1.38, 1.10, z) * (.7 + .6 * ray)); c = mix(c, col['iris'], .35 * ray)
        c = mix(c, col['black'], .8 * ss(.262, .295, r)); c = mix(c, col['black'], ss(.118, .108, r))
        C = mix(C, np.array([240, 200, 190]) / 255, .35 * ss(.34, .56, x)); C = C + (c - C) * iris[:, None]
        C = mix(C, np.ones(3), ss(.062, .052, np.sqrt((P[:, 0] * 1.0 + .13) ** 2 + (z - 1.485) ** 2))); C = mix(C, np.ones(3), .7 * ss(.030, .022, np.sqrt((P[:, 0] - .12) ** 2 + (z - 1.22) ** 2)))
    elif part == 'tongue': C = mix(C, col['mouth'], .6 * ss(.022, .0, x))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'eye': .06, 'tongue': .3}.get(part, .34)
    return lambda q: ((noise(q * 34) * .0024 + noise(q * 90) * .0010) * (part != 'eye'), np.ones(len(q)), noise(q * 9) if part != 'eye' else np.full(len(q), .5), np.full(len(q), r))
