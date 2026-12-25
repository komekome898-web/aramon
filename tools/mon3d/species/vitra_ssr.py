"""玻璃の天使ヴィトラ。全身がステンドグラスのアーク。金の枠に色ガラスをはめた翼と、背の薔薇窓。"""
import numpy as np
import ark as base
from sculpt import Blade, Cone, Part, rot
from sculpt import smoothstep as ss

NAME = 'vitra_ssr'
MOTION = 'vitra'
CRISP = True
EXTRA = {'glow': .40, 'dim': .55, 'bound': 2.0}
SHADE = (.50, .48, .80)
CLEAR = {'pane.*': .80, 'window': .74, 'sprout': .55, 'floor': 1.}
LOOSE = 'floor'
PALETTE = {
    'skin': (120, 170, 240), 'gold': (226, 166, 62), 'lead': (92, 66, 40), 'leaf': (60, 190, 130), 'leafl': (130, 235, 170), 'mask': (250, 246, 236),
    'ruby': (232, 40, 74), 'rose': (255, 122, 160), 'amber': (255, 176, 40), 'lemon': (255, 232, 110), 'emerald': (30, 176, 110), 'mint': (130, 236, 200),
    'azure': (40, 140, 246), 'sky': (150, 214, 255), 'cobalt': (36, 60, 200), 'violet': (138, 74, 222), 'lilac': (206, 166, 255), 'milk': (255, 250, 240), 'eye': (255, 190, 50), 'night': (40, 36, 96),
    'brown': (120, 170, 240), 'bark': (120, 170, 240), 'ivory': (255, 250, 240), 'red': (232, 40, 74),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
NAMES = list(PALETTE)
ROOT = np.array([.17, .405, .93])
BONES = {**base.BONES,
    'wingAL': ('chest', ROOT, ROOT + [.30, .08, .30]), 'wingBL': ('wingAL', ROOT + [.30, .08, .30], ROOT + [.62, .12, .50]), 'wing1L': ('wingBL', ROOT + [.62, .12, .50], ROOT + [.95, .16, .70]), 'floor': (None, (0, 0, 0), (0, 0, .1))}
BONE_R = {**base.BONE_R, 'wingA': .30, 'wingB': .28, 'wing1': .34}
TEXEL = {**base.TEXEL, 'pane1': .9, 'pane2': .9, 'window': 1.0, 'head': 1.7}
mix = lambda c, color, t: c + ((COL[color] if isinstance(color, str) else color) - c) * np.clip(t, 0, 1)[:, None]


def feather(a, ln):
    """翼のガラス1枚の付け根・先・横幅の向き。a は水平からの角度"""
    t = np.radians(a); d = np.array([np.cos(t), .14 + .10 * np.cos(t), np.sin(t)]); d /= np.linalg.norm(d); return d, ln


LONG = [(72, 1.02), (57, 1.24), (43, 1.36), (29, 1.36), (15, 1.26), (1, 1.10), (-14, .90), (-31, .68)]
SHORT = [(64, .66), (45, .78), (25, .80), (5, .70), (-17, .54)]
WC = np.array([0, .300, 1.300])      # 薔薇窓の中心


def pane(p, rows, r0, w, y, h):
    for a, ln in rows:
        d, _ = feather(a, ln); o = ROOT + [0, y, 0]
        p.add(Blade(o + d * r0, o + d * ln * .72, w * .50, w, h, h, (0, 1, 0)), k=.002); p.add(Blade(o + d * ln * .70, o + d * ln, w, w * .34, h, h * .7, (0, 1, 0)), k=.006)


class Window:
    """薔薇窓の板。輪のうすいガラス"""
    def __init__(self, r0, r1, h): self.r0, self.r1, self.h = r0, r1, h

    def bounds(self): e = np.array([self.r1 + .03, self.h, self.r1 + .03]); return WC - e, WC + e

    def dist(self, x, y, z):
        q = np.hypot(x, z - WC[2]); a = np.arctan2(x, z - WC[2]); out = self.r1 - .035 * (1 - np.abs(np.cos(a * 6)))
        return np.maximum(np.maximum(np.abs(y - WC[1]) - self.h, q - out), self.r0 - q)



class Disc:
    """床に置く円の板(上の面だけを使う)"""
    def __init__(self, r, h=.03): self.r, self.h = r, h

    def bounds(self): return np.array([-self.r, -self.r, .015 - 2 * self.h]), np.array([self.r, self.r, .015])

    def dist(self, x, y, z): return np.maximum(np.abs(z - .015 + self.h) - self.h, np.hypot(x, y) - self.r)


def parts():
    own = {p.name: p for p in base.parts()}; h = Part('head', voxel=.0062, tris=2040, bone='head')
    for i in own['head'].items[:4]: h.items.append(i)
    out = [h, own['body'], own['arm'], own['leg']]
    w = Part('window', voxel=.0065, tris=700, bone='head'); w.add(Window(.33, .600, .011), mat='sky', k=.002)
    f = Part('frame', voxel=.0068, tris=2300, bone='head')
    for r, t in ((.595, .017), (.475, .010)):
        q = [WC + [np.sin(a) * r * (1 - (.0 if r < .5 else .045) * (1 - abs(np.cos(a * 6)))), 0, np.cos(a) * r * (1 - (.0 if r < .5 else .045) * (1 - abs(np.cos(a * 6))))] for a in np.linspace(0, np.pi, 49)]
        for a, b in zip(q[:-1], q[1:]): f.add(Cone(a, b, t, t), k=.004, mat='gold', mirror=True)
    for i in range(0, 7):
        a = np.pi * i / 6; o = np.array([np.sin(a), 0, np.cos(a)]); f.add(Cone(WC + o * .34, WC + o * .62, .010, .012), k=.006, mat='gold', mirror=True); f.ball(WC + o * .640, .028, k=.008, mat='gold', mirror=True)
    p1 = Part('pane1', voxel=.0070, tris=2400); p1.bones = ['wingA', 'wingB', 'wing1']; pane(p1, LONG, .20, .135, .035, .012)
    p2 = Part('pane2', voxel=.0070, tris=1300); p2.bones = ['wingA', 'wingB']; pane(p2, SHORT, .12, .108, -.012, .012)
    s = Part('spine', voxel=.0060, tris=900); s.bones = ['chest', 'wingA', 'wingB']
    for a, ln in LONG[:7]:
        d, _ = feather(a, ln); s.add(Cone(ROOT + [0, .035, 0] + d * .05, ROOT + [0, .035, 0] + d * ln * .80, .015, .005), k=.010, mat='gold')
    s.items = [(i[0], *i[1:]) for i in s.items]; s.ball(ROOT + [0, .0, 0], .085, k=.03, mat='gold'); s.ball(ROOT + [.005, .085, 0], .052, k=.004, mat='ruby')
    for q in (p1, p2, s): q.items = [x for i in q.items for x in (i, (base_mirror(i[0]), *i[1:]))]
    o = Part('halo', voxel=.0045, tris=504, bone='crest1'); o.add(base.Ring(), mat='gold')
    k = Part('stalk', voxel=.004, tris=88, bone='crest2'); k.cone((0, .15, 1.77), (0, .107, 1.821), .019, .012, mat='gold')
    g = Part('gem', voxel=.0045, tris=260, bone='head'); g.ball((0, -.375, 1.440), (.042, .030, .062), mat='ruby', k=.004); g.ball((0, -.350, 1.440), (.064, .024, .086), mat='gold', k=.004)
    q = Part('floor', voxel=.014, tris=90, only=True, bone='floor'); q.add(Disc(1.15), mat='sky')      # 羽を通って床に落ちる色の光
    return [*out, w, f, p1, p2, s, o, k, g, q]


def base_mirror(s):
    from sculpt import _Mirror
    return _Mirror(s)


def sheets(): return [s for s in base.sheets() if s['name'] == 'sprout']


def shed(part, P, N): return N[:, 2] < .5 if part == 'floor' else None


displace = base.displace
RNG = np.random.default_rng(7); GRID = RNG.random((40, 40, 40, 3)); TONE = RNG.random((40, 40, 40))


def cells(P, s):
    """立体のひびわれ模様。(いちばん近い境目までの距離, かけらごとの番号)"""
    q = P / s + 17.; i = np.floor(q).astype(int); d1 = np.full(len(P), 9.); d2 = d1.copy(); tag = np.zeros(len(P)); p1 = np.zeros((len(P), 3)); near = []
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                j = i + [a, b, c]; J = j % 40; o = j + .12 + .76 * GRID[J[:, 0], J[:, 1], J[:, 2]]; near.append(o); d = ((q - o) ** 2).sum(1)
                m = d < d1; d1 = np.where(m, d, d1); tag = np.where(m, TONE[J[:, 0], J[:, 1], J[:, 2]], tag); p1 = np.where(m[:, None], o, p1)
    e = np.full(len(P), 9.)
    for o in near:
        v = o - p1; L = np.linalg.norm(v, axis=1); ok = L > 1e-6; e = np.where(ok, np.minimum(e, ((p1 + o) / 2 - q) @ np.eye(3) @ np.zeros(3) + np.sum(((p1 + o) / 2 - q) * v, 1) / np.maximum(L, 1e-6)), e)
    return e * s, tag


def glass(tones, tag, edge, w=.006):
    """tones から番号で色を選び、境目に金の鉛線を引く。真ん中ほど明るい"""
    k = np.minimum((tag * len(tones)).astype(int), len(tones) - 1); c = np.array([COL[t] for t in tones])[k]
    c = c * (.62 + .42 * ss(.0, .050, edge))[:, None] + .05 * ss(.03, .07, edge)[:, None]; c = mix(c, 'gold', ss(w + .0025, w - .0005, edge)); return np.clip(c, 0, 1)


def wing(P, rows, r0, w, y):
    """いちばん近い羽ガラスの中の位置から塗る"""
    q = np.c_[np.abs(P[:, 0]), P[:, 1:]] - ROOT - [0, y, 0]; best = np.full(len(P), 9.); idx = np.zeros(len(P), int); T, S = np.zeros(len(P)), np.zeros(len(P))
    for i, (a, ln) in enumerate(rows):
        d, _ = feather(a, ln); t = q @ d; s = np.linalg.norm((q - np.outer(t, d))[:, [0, 2]], axis=1); u = np.clip(t / ln, 0, 1); half = np.where(u < .72, w * (.5 + .5 * u / .72), w * (1 - .66 * (u - .72) / .28)); e = s / np.maximum(half, 1e-3) + np.where(t > ln, 2, 0)
        m = e < best; best = np.where(m, e, best); idx = np.where(m, i, idx); T = np.where(m, u, T); S = np.where(m, half - s, S)
    return idx, T, S


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('head', 'body', 'arm', 'leg'):
        e, tag = cells(np.c_[x, y, z], .185 if part != 'leg' else .15)
        tones = dict(head=['azure', 'cobalt', 'sky', 'azure', 'violet', 'cobalt', 'sky'], body=['cobalt', 'azure', 'violet', 'azure', 'emerald'], arm=['violet', 'ruby', 'rose', 'violet', 'cobalt'], leg=['cobalt', 'violet', 'azure'])[part]
        c = glass(tones, tag, e)
        if part == 'head':
            rim, eye, nose = base.face(x, z); on = ss(-.055, -.13, y); f = mix(COL['mask'] * np.ones((len(P), 1)), 'sky', .30 * ss(1.15, .98, z)); f = mix(f, 'rose', .55 * ss(.070, .030, np.hypot(x - .270, (z - 1.140) * 1.3)))
            u, v = x - .238, z - 1.262; lid = v - .030 + 9 * u * u      # 伏し目がちの金の瞳
            ey = np.maximum(np.hypot(u / .062, v / .066) - 1, 0); f = mix(f, 'night', ss(1.14, 1.06, np.hypot(u / .062, v / .066))); g = mix(COL['amber'] * np.ones((len(P), 1)), 'lemon', ss(.03, -.05, v)); g = mix(g, 'night', ss(1.1, .85, np.hypot(u / .020, v / .034))); g = mix(g, 'milk', ss(.017, .012, np.hypot(u + .018, v - .022)))
            f = mix(f, g, ss(1.02, .95, np.hypot(u / .054, v / .058))); lidz = .016 - 5 * (u + .004) ** 2; on2 = ss(1.10, 1.04, np.hypot(u / .066, v / .070)); f = mix(f, 'mask', ss(lidz - .002, lidz + .002, v) * on2); f = mix(f, 'night', ss(.007, .004, np.abs(v - lidz)) * ss(.074, .062, np.abs(u))); f = mix(f, 'gold', ss(1.05, .92, nose)); f = mix(f, 'night', ss(.006, .003, np.abs(z - 1.112 - 1.6 * x * x)) * ss(.060, .048, x))
            f = mix(f, 'amber', ss(.007, .004, np.abs(x - .238)) * ss(1.185, 1.175, z) * ss(1.045, 1.06, z))      # 目の下の金の筋
            c = mix(c, f, ss(.0, -.004, rim) * on); c = mix(c, 'gold', ss(.013, .008, np.abs(rim - .004)) * on)
        if part == 'body':
            dz = z - .45; r = ((x / .335) ** 2.1 + np.abs(dz / np.where(dz < 0, .165, .330)) ** 2.1) ** .48; on = ss(-.068, -.138, y); a = np.arctan2(x, z - .56); q = np.hypot(x, z - .56)
            k = np.floor(a / (np.pi / 6)); tone = np.array([COL[t] for t in ('amber', 'ruby', 'lemon', 'ruby', 'amber', 'rose')])[np.clip(k, 0, 5).astype(int)]; b = tone * (.85 + .35 * ss(.06, .2, q))[:, None]
            star = np.abs(np.sin(a * 2)) ** .7 * .10 + .040; line = np.minimum(np.abs(np.sin(a * 6)) * q * .17, np.abs(q - .175)); b = mix(b, 'gold', ss(.0075, .0045, line)); b = mix(b, 'lemon', 0 * q); b = mix(b, 'milk', ss(.004, -.002, q - (.150 - .115 * np.abs(np.sin(a * 2)) ** .55))); b = mix(b, 'gold', ss(.007, .004, np.abs(q - (.150 - .115 * np.abs(np.sin(a * 2)) ** .55))))
            c = mix(c, np.clip(b, 0, 1), ss(1.0, .985, r) * on); c = mix(c, 'gold', ss(.040, .025, np.abs(r - 1.0)) * on)
        return c
    if part in ('pane1', 'pane2'):
        rows, r0, w, y0 = (LONG, .20, .135, .035) if part == 'pane1' else (SHORT, .12, .108, -.012); i, t, s = wing(P, rows, r0, w, y0)
        A = ['ruby', 'rose', 'amber', 'lemon', 'emerald', 'mint', 'azure', 'violet'] if part == 'pane1' else ['lilac', 'sky', 'milk', 'sky', 'lilac']; B = ['violet', 'ruby', 'ruby', 'amber', 'mint', 'azure', 'cobalt', 'cobalt'] if part == 'pane1' else ['violet', 'azure', 'sky', 'azure', 'violet']
        a, b = (np.array([COL[n] for n in L])[i] for L in (A, B)); c = a + (b - a) * ss(.45, 1., t)[:, None]; seg = np.floor(t * 5 + i * .37); c = c * (.86 + .28 * ((seg * 7 + i * 3) % 5) / 4)[:, None]
        cut = np.abs((t * 5 + i * .37 + .5 + s * 2.0) % 1 - .5) * .19; c = mix(c, 'gold', ss(.0095, .006, cut)); return np.clip(mix(c, 'gold', ss(.013, .009, s)), 0, 1)
    if part == 'window':
        a = np.arctan2(x, z - WC[2]); q = np.hypot(x, z - WC[2]); k = np.clip(np.floor(a / (np.pi / 6)), 0, 5).astype(int); inner = np.array([COL[t] for t in ('sky', 'rose', 'lilac', 'mint', 'sky', 'lilac')])[k]; outer = np.array([COL[t] for t in ('azure', 'ruby', 'violet', 'emerald', 'cobalt', 'amber')])[k]
        c = np.where((q < .475)[:, None], inner, outer); m = np.abs((a / (np.pi / 6)) % 1 - .5); dot = np.hypot(m * np.pi / 6 * .537, q - .537); c = mix(c, 'lemon', ss(.040, .034, dot)); return mix(c, 'gold', ss(.009, .005, np.abs(dot - .040)))
    if part == 'floor':
        r = np.hypot(x, y) / 1.15; a = np.arctan2(x, y); n1, n2 = 12, 6; ring = np.where(r < .30, 0, np.where(r < .66, 1, 2)); k = np.where(ring == 1, np.floor(a / np.pi * n2 + .5), np.floor(a / np.pi * n1)).astype(int)
        T = np.array([[COL[t] for t in L] for L in (('lemon', 'milk', 'amber', 'lemon'), ('ruby', 'azure', 'amber', 'emerald'), ('violet', 'rose', 'cobalt', 'mint'))]); c = T[ring, k % 4]
        edge = np.minimum(np.abs(np.sin(np.where(ring == 1, a * n2 + np.pi / 2, a * n1))) * r * (.12 if True else 0), np.minimum(np.abs(r - .30), np.abs(r - .66))); return c * (ss(.006, .022, edge) * ss(1., .62, r) * (.75 + .25 * noise(P * 3)))[:, None]
    if part == 'gem': return mix(C, 'milk', ss(.016, .010, np.hypot(P[:, 0] + .012, z - 1.462)) * (C[:, 1] < .5))
    if part == 'halo': return mix(C, 'milk', .5 * ss(.19, .13, np.hypot(x, y)))
    return C


def paint_sheet(name, side, P, UV, base_, noise):
    u, v = UV.T; m = np.abs(u - .5) * 2; c = COL['emerald'] + (COL['mint'] - COL['emerald']) * ss(.2, .9, v)[:, None]
    c = mix(c, 'gold', ss(.09, .05, m)); return mix(c, 'gold', ss(.80, .90, m)), (lambda q: np.zeros(len(q))), np.full(len(P), .12)


def detail(part, HP, HN, Scales, noise):
    def f(q):
        n = len(q); h = np.zeros(n)
        if part in ('head', 'body', 'arm', 'leg'): h = .0022 * ss(.010, .003, cells(np.c_[np.abs(q[:, 0]), q[:, 1:]], .185 if part != 'leg' else .15)[0]) + .0006 * noise(q * 12)
        return h, np.ones(n), np.full(n, .5), np.full(n, .12)
    return f
