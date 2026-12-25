"""ユラギ。透ける傘の中に灯りをともし、宙に浮くクラゲ。長い触手の先にも小さな灯り。"""
import numpy as np
from sculpt import Part, rot
from sculpt import smoothstep as ss

NAME = 'jelly'
MOTION = 'jelly'
CRISP = True
EXTRA = {'glow': .55, 'dim': .55, 'bound': 1.9, 'open': 1, 'rage': (.66, .03, .36)}
SHADE = (.45, .50, .85)
CLEAR = {'bell': .34, 'veil': .34}
PALETTE = {
    'bell': (52, 138, 246), 'deep': (40, 74, 190), 'violet': (150, 96, 232), 'ice': (206, 242, 255), 'aqua': (92, 226, 240),
    'body': (44, 62, 168), 'belly': (110, 170, 246), 'dark': (18, 20, 70), 'lamp': (255, 190, 84), 'flame': (255, 246, 206), 'ember': (255, 120, 70),
    'eye': (16, 18, 60), 'iris': (90, 232, 240), 'white': (255, 255, 255), 'ring': (255, 176, 214), 'blush': (170, 120, 236),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
C, R = np.array([0, .02, 1.47]), np.array([.60, .60, .50])      # 傘の楕円
RIM = 1.345

BONES = {
    'hips': (None, (0, .02, .98), (0, .02, 1.08)), 'spine': ('hips', (0, .02, 1.08), (0, .02, 1.16)), 'chest': ('spine', (0, .02, 1.16), (0, .02, 1.24)),
    'neck': ('chest', (0, .02, 1.24), (0, .02, 1.30)), 'head': ('neck', (0, .02, 1.30), (0, .02, 1.95)),
    'armL': ('chest', (.17, -.03, 1.06), (.36, -.12, .86)), 'foreL': ('armL', (.36, -.12, .86), (.47, -.17, .62)), 'handL': ('foreL', (.47, -.17, .62), (.42, -.23, .40)),
    'cape1': ('hips', (0, .13, .98), (0, .20, .62)), 'cape2': ('cape1', (0, .20, .62), (0, .16, .20)),
    'skirtL': ('hips', (.13, .04, .98), (.24, .06, .30)), 'hair1L': ('head', (.50, .02, 1.36), (.60, .06, .98)), 'hair2L': ('hair1L', (.60, .06, .98), (.54, .06, .58)),
}
BONE_R = {'hips': .17, 'spine': .18, 'chest': .22, 'neck': .24, 'head': .6, 'arm': .08, 'fore': .07, 'hand': .08, 'cape1': .13, 'cape2': .12, 'skirt': .15, 'hair1': .12, 'hair2': .10}
TEXEL = {'core': 1.5, 'eyes': 1.8, 'bell': 1.0, 'lamp': 1.6}


def mix(c, color, t):
    if isinstance(color, str): color = COL[color]
    return c + (color - c) * np.clip(t, 0, 1)[:, None]


def lobes(x, y): return np.cos(np.arctan2(x, -y) * 10)


class Bell:
    """うすい傘。すそは波打ち、少し外へ反る"""
    def __init__(self, r=1., t=.020, rim=RIM, wave=.030): self.r, self.t, self.rim, self.w = r, t, rim, wave

    def bounds(self): e = R * self.r * 1.2; return np.array([-e[0], -e[1], self.rim - .12]) + [0, C[1], 0], np.array([e[0], e[1] + C[1], C[2] + e[2] + .02])

    def dist(self, x, y, z):
        y = y - C[1]; h = z - C[2]; rho = np.sqrt(x * x + y * y); flare = .085 * ss(RIM + .13, RIM - .06, z)
        k = 1 + .030 * lobes(x, y) * ss(RIM + .30, RIM - .02, z)      # すそへ向かって縦のうねが立つ
        u = np.sqrt(((rho - flare) / (R[0] * self.r * k)) ** 2 + (np.maximum(h, -.10) / (R[2] * self.r)) ** 2)
        f = (u - 1) * R[2] * self.r * .85
        rim = self.rim - self.w * lobes(x, y)
        return np.maximum(np.abs(f + self.t) - self.t, rim - z)


def parts():
    b = Part('bell', voxel=.0085, tris=2300, bone='head'); b.add(Bell(), mat='bell', k=.004)
    # 灯り: 傘のてっぺんの中。まわりを4つの輪が囲む
    l = Part('lamp', voxel=.0052, tris=560, bone='head')
    l.ball((0, .02, 1.645), (.098, .098, .112), mat='lamp'); l.cone((0, .02, 1.72), (0, .02, 1.815), .050, .004, k=.05, mat='lamp')
    g = Part('rings', voxel=.0050, tris=900, bone='head')
    for a in (45, 135):
        t = np.radians(a); c = np.array([np.sin(t) * .215, .02 - np.cos(t) * .215, 1.63]); o = np.array([np.sin(t), -np.cos(t), 0]); s = np.array([np.cos(t), np.sin(t), 0])
        q = [(*(c + (o * -np.cos(v) + s * np.sin(v)) * .088 + [0, 0, -.05 * np.cos(v)]), .021) for v in np.linspace(.5, 2 * np.pi - .5, 9)]
        g.chain(q, n=3, k=.004, mat='ring', mirror=True)
    # 顔のある本体。灯りの真下から、しずくのように下へ細くなる
    m = Part('core', voxel=.0068, tris=1700); m.bones = ['hips', 'spine', 'chest', 'neck', 'head']
    m.ball((0, .01, 1.215), (.300, .270, .225), mat='body'); m.ball((0, .02, 1.40), (.20, .19, .16), k=.10, mat='body')
    m.ball((0, .02, 1.00), (.165, .155, .13), k=.10, mat='body')
    for a in np.arange(0, 181, 36):      # 首まわりのひだ
        t = np.radians(a); m.ball((np.sin(t) * .175, .02 - np.cos(t) * .165, 1.005), (.062, .062, .05), k=.03, mirror=0 < a < 180, mat='belly')
    e = Part('eyes', voxel=.0036, tris=420, bone='chest')
    e.ball((.128, -.222, 1.205), (.062, .034, .078), rot(0, 0, 28), mirror=True, mat='eye')
    # 腕のように使う2本の触手。先に灯りの玉
    a = Part('arms', voxel=.0050, tris=1300); a.bones = ['chest', 'arm', 'fore', 'hand']
    a.chain([(.12, -.01, 1.08, .058), (.24, -.07, .985, .052), (.36, -.12, .86, .046), (.445, -.155, .74, .041), (.47, -.175, .61, .036), (.445, -.205, .49, .031), (.385, -.235, .425, .026)], n=5, k=.006, mirror=True, mat='body')
    for k in range(6):      # 吸盤のつぶ
        t = k / 5; a.ball((.30 + .165 * np.sin(t * 1.5), -.135 - .070 * t, .90 - .42 * t), .020 - .006 * t, k=.006, mirror=True, mat='aqua')
    d = Part('bead', voxel=.0048, tris=420); d.bones = ['hand']
    d.ball((.350, -.248, .418), .060, mirror=True, mat='lamp')
    # 後ろへ流れる、ひだのついた4本の帯
    r = Part('ribbon', voxel=.0060, tris=3000); r.bones = ['hips', 'cape1', 'cape2', 'skirt']
    for x0, y0, x1, y1, z1, ph in ((.050, .09, .075, .22, .10, 0), (.115, -.02, .195, -.03, .20, 1.6), (.12, .09, .27, .16, .26, 3.)):
        q = []
        for t in np.linspace(0, 1, 13): q.append((x0 + (x1 - x0) * t + .045 * t * np.sin(t * 8 + ph), y0 + (y1 - y0) * t + .035 * t * np.cos(t * 7 + ph), .99 + (z1 - .99) * t, .055 * (1 - t) ** .7 + .010))
        r.chain(q, n=3, k=.006, mirror=True, mat='belly')
        for i in range(1, 12):      # ふちのひだ
            p, w = np.array(q[i][:3]), q[i][3]
            for s in (-1, 1): r.ball(p + [s * w * .95, 0, .02 * s], (w * .55, w * .24, w * 1.0), k=.022, mirror=True, mat='bell')
    # 傘のふちから下がる細い糸
    h = Part('thread', voxel=.0046, tris=1300); h.bones = ['head', 'hair1', 'hair2']
    for deg, ln in ((38, .55), (78, .82), (112, .70), (150, .78)):
        t = np.radians(deg); o = np.array([np.sin(t), -np.cos(t)]) * .615
        q = [(o[0] * (1 + .10 * np.sin(v * 2.4)) + .02 * np.sin(v * 9 + deg), .02 + o[1] * (1 + .10 * np.sin(v * 2.4)) + .02 * np.cos(v * 8 + deg), 1.36 - ln * v, .015 - .008 * v) for v in np.linspace(0, 1, 8)]
        h.chain(q, n=3, k=.003, mirror=True, mat='aqua'); h.ball(q[-1][:3], .020, k=.006, mirror=True, mat='ice')
    return [b, l, g, m, e, a, d, r, h]


def sheets(): return []


def shed(part, P, N):
    return ((P - C) * [1, 1, .8] * N).sum(1) < 0 if part == 'bell' else None      # 傘は外側の1枚だけ(重なりの順番が乱れてまだらになるのを防ぐ)


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C_, noise):
    x, y, z = P.T; y0 = y - C[1]
    if part == 'bell':
        up = ss(RIM, 1.95, z); c = mix(COL['violet'], 'bell', ss(RIM + .02, RIM + .22, z)); c = mix(c, 'ice', .22 * ss(.55, 1., up))
        a = np.arctan2(x, -y0); rib = np.abs(np.sin(a * 5)); c = mix(c, 'ice', .75 * ss(.10, .03, rib) * ss(1.90, 1.60, z))
        rho = np.hypot(x, y0); k = np.round(a / (np.pi / 10)); d = np.hypot((a - k * np.pi / 10) * rho, (z - 1.52 - .10 * (k % 2)) * 1.0); c = mix(c, 'ice', ss(.034, .026, d))
        return mix(c, 'ice', ss(.030, .012, z - (RIM - .030 * lobes(x, y))))
    if part == 'lamp': return mix(mix(COL['ember'], 'lamp', ss(1.54, 1.63, z)), 'flame', ss(1.62, 1.74, z))
    if part == 'bead': return mix(COL['lamp'], 'flame', ss(.40, .46, z))
    if part == 'core':
        c = mix(COL['body'], 'violet', .55 * ss(1.18, 1.36, z)); c = mix(c, 'belly', .85 * ss(1.09, .99, z)); front = ss(-.05, -.18, y)
        c = mix(c, 'blush', .8 * front * ss(.050, .020, np.hypot(np.abs(x) - .185, (z - 1.115) * 1.5)))
        c = mix(c, 'dark', front * ss(.0085, .004, np.abs(z - 1.118 - 6 * x * x)) * ss(.040, .030, np.abs(x)))      # 小さな口
        s = noise(P * 34); return mix(c, 'aqua', .8 * ss(.80, .86, s) * ss(-.1, .12, y))
    if part == 'eyes':
        u, v = np.abs(x) - .128, z - 1.205; c = mix(COL['eye'], 'body', .8 * ss(.0, -.07, v)); c = mix(c, 'iris', .95 * ss(-.012, -.060, v) * ss(.052, .034, np.abs(u)))
        c = mix(c, 'white', ss(.020, .015, np.hypot(u + .018, (v - .030)))); return mix(c, 'white', ss(.011, .007, np.hypot(u - .022, v + .026)))
    if part == 'arms': return mix(C_, 'aqua', .75 * ss(.75, .45, z) * (C_[:, 1] < .6))
    if part == 'ribbon': return mix(mix(C_, 'violet', .7 * ss(.7, .15, z)), 'ice', .30 * ss(.45, .8, noise(P * [30, 30, 8])))
    if part == 'rings': return C_
    return C_


def detail(part, HP, HN, Scales, noise):
    def surface(q): return .0005 * (noise(q * 18) - .5), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .3)
    return surface
