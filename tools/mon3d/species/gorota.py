"""ゴロタ。青い氷の結晶でできた甲羅を背負う、丸っこいアルマジロ。"""
import numpy as np
from sculpt import Part, rot
from sculpt import smoothstep as ss

NAME = 'gorota'
MOTION = 'roller'
CRISP = True
EXTRA = {'glow': .55, 'dim': .60, 'bound': 1.6}
SHADE = (.62, .64, .92)
LOOSE = 'ball'
PALETTE = {
    'skin': (150, 172, 226), 'skind': (98, 116, 186), 'belly': (252, 244, 232), 'pink': (250, 164, 176), 'nose': (92, 82, 140), 'claw': (232, 248, 255), 'eye': (30, 34, 92), 'iris': (70, 150, 246), 'white': (255, 255, 255),
    'ice': (64, 154, 246), 'iced': (28, 82, 206), 'icel': (176, 230, 255), 'frost': (240, 252, 255), 'groove': (20, 48, 146),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
C, R = np.array([0, .10, .80]), np.array([.56, .55, .60])      # 甲羅の楕円

BONES = {
    'hips':   (None,    (0, .06, .42), (0, .06, .58)), 'spine':  ('hips',  (0, .06, .58), (0, .05, .78)), 'chest':  ('spine', (0, .05, .78), (0, -.02, 1.02)),
    'neck':   ('chest', (0, -.06, 1.02), (0, -.16, 1.10)), 'head':   ('neck',  (0, -.16, 1.10), (0, -.28, 1.42)), 'jaw': ('head', (0, -.42, 1.06), (0, -.66, 1.00)),
    'thighL': ('hips',  (.22, .0, .40), (.26, -.06, .25)), 'shinL':  ('thighL', (.26, -.06, .25), (.27, -.01, .10)), 'footL':  ('shinL', (.27, -.01, .10), (.29, -.24, .05)),
    'clavL':  ('chest', (.20, -.10, .92), (.32, -.14, .90)), 'armL':   ('clavL', (.32, -.14, .90), (.45, -.22, .76)), 'foreL':  ('armL',  (.45, -.22, .76), (.49, -.34, .62)), 'handL':  ('foreL', (.49, -.34, .62), (.48, -.46, .53)),
    'ear1L':  ('head',  (.17, -.20, 1.33), (.31, -.13, 1.66)), 'tail1': ('hips', (0, .52, .34), (0, .74, .20)), 'tail2': ('tail1', (0, .74, .20), (0, 1.02, .16)),
}
BONES['ball'] = (None, (0, 0, .64), (0, 0, .8))      # 丸まった姿の中心
BONE_R = {'hips': .34, 'spine': .36, 'chest': .34, 'neck': .20, 'head': .30, 'jaw': .10, 'thigh': .16, 'shin': .14, 'foot': .15, 'clav': .14, 'arm': .12, 'fore': .11, 'hand': .12, 'ear1': .10, 'tail1': .13, 'tail2': .11}
TEXEL = {'head': 1.7, 'shell': 1.25, 'eyes': 2.0, 'crystal': 1.1}
mix = lambda c, color, t: c + ((COL[color] if isinstance(color, str) else color) - c) * np.clip(t, 0, 1)[:, None]


def fib(n):
    i = np.arange(n) + .5; p = np.arccos(1 - 2 * i / n); t = np.pi * (1 + 5 ** .5) * i; return np.c_[np.cos(t) * np.sin(p), np.sin(t) * np.sin(p), np.cos(p)]


FACES = fib(150)
EDGES = [-68, -36, -8, 18, 44, 72, 116]      # 甲羅の帯の境目(横から見た角度。後ろ下から頭の上へ)


def polar(x, y, z):
    """甲羅の中での位置: (切り子の半径, 帯の番号, 帯の中の位置0-1, 角度)"""
    u, v, w = np.abs(x - C[0]) / R[0], (y - C[1]) / R[1], (z - C[2]) / R[2]; r = np.full(np.broadcast(u, v, w).shape, -9.)
    for n in FACES:
        if n[0] > -.2: r = np.maximum(r, n[0] * u + n[1] * v + n[2] * w)
    a = np.degrees(np.arctan2(w, v)); k = np.clip(np.searchsorted(EDGES, a) - 1, 0, len(EDGES) - 2); e = np.array(EDGES); return r, k, np.clip((a - e[k]) / (e[k + 1] - e[k]), 0, 1), a


class Shell:
    """切り子の氷でできた段々の甲羅。上の段が下の段へかぶさる"""
    def bounds(self): e = R * 1.16; return C - e, C + e

    def dist(self, x, y, z):
        r, k, t, a = polar(x, y, z); size = 1.0 + .075 * (1 - t) + np.where((k == 0) | (k == 5), .02, 0); s = min(R); outer = (r - size) * s
        side = np.abs(x) / R[0]; front = np.maximum(-68 - a, a - 116) * np.pi / 180 * .5 * np.sqrt(np.maximum((y - C[1]) ** 2 + (z - C[2]) ** 2, 1e-4)); front = np.where(a < -120, .3, front)
        return np.maximum(np.maximum(outer, (.86 - r) * s), front) * .85


class Crystal:
    """六角柱の結晶。先はとがる"""
    def __init__(self, a, d, ln, r, seed=0):
        self.a = np.array(a, float); d = np.array(d, float); self.d = d / np.linalg.norm(d); s = np.cross(self.d, [1, .2, .1]); self.s = s / np.linalg.norm(s); self.t = np.cross(self.d, self.s); self.l, self.r = ln, r; g = np.random.default_rng(seed); self.off = g.uniform(.80, 1.12, 6)

    def bounds(self): e = self.a + self.d * self.l; r = self.r * 1.3; return np.minimum(self.a, e) - r, np.maximum(self.a, e) + r

    def dist(self, x, y, z):
        x, y, z = x - self.a[0], y - self.a[1], z - self.a[2]; dot = lambda v: x * v[0] + y * v[1] + z * v[2]; h, u, v = dot(self.d), dot(self.s), dot(self.t); m = np.full(np.shape(h), -9.)
        for i in range(6):
            c, s = np.cos(i * np.pi / 3), np.sin(i * np.pi / 3); q = c * u + s * v; r = self.r * self.off[i]; m = np.maximum(m, np.maximum(q - r, (q + (h - self.l) * r / (self.l * .42)) * .82))
        return np.maximum(m, -h - .06)


class Orb:
    """丸まった姿: 切り子の氷の玉。甲羅と同じ帯が一周する"""
    def bounds(self): return np.array([-.70, -.70, -.06]), np.array([.70, .70, 1.34])

    def dist(self, x, y, z):
        w = z - .64; r = np.full(np.broadcast(x, y, w).shape, -9.)
        for n in FACES:
            if n[0] > -.2: r = np.maximum(r, n[0] * np.abs(x) + n[1] * y + n[2] * w)
        t = (np.degrees(np.arctan2(w, y)) % 40) / 40; return (r - .585 * (1 + .055 * t)) * .9


def on(a, x):
    """甲羅の上の点と外向き。a=横から見た角度、x=横の位置"""
    t = np.radians(a); c = np.sqrt(max(1 - (x / R[0]) ** 2, 0)); n = np.array([x / R[0], np.cos(t) * c, np.sin(t) * c]); p = C + n * R; o = n / R; return p, o / np.linalg.norm(o)


def parts():
    m = dict(mirror=True)
    s = Part('shell', voxel=.0070, tris=3600); s.bones = ['hips', 'spine', 'chest']; s.add(Shell(), mat='ice')
    k = Part('crystal', voxel=.0056, tris=2400); k.bones = ['hips', 'spine', 'chest']; i = 0
    for a, x, l, r in ((96, 0, .26, .070), (66, 0, .36, .088), (36, 0, .40, .096), (8, 0, .33, .086), (-20, 0, .24, .070), (80, .20, .22, .060), (50, .21, .29, .070), (22, .22, .28, .070), (-6, .21, .21, .058), (62, .385, .19, .052), (34, .40, .20, .054), (6, .39, .16, .048), (20, .545, .10, .105)):
        p, n = on(a, x); i += 1; d = n + np.array([.0, .10, .12]); k.add(Crystal(p - n * .05, d, l, r, i), k=.004, mat='ice', mirror=x > 0)
        if x == 0 and l > .3: k.add(Crystal(p - n * .05 + [.075, 0, .02], d + [.42, 0, .05], l * .55, r * .58, i + 20), k=.004, mat='ice', mirror=True)
    b = Part('body', voxel=.0078, tris=1800); b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot']
    b.ball((0, .03, .615), (.480, .455, .475), mat='skin'); b.ball((0, -.03, .92), (.33, .30, .27), k=.10, mat='skin'); b.ball((0, -.12, 1.06), (.22, .21, .17), k=.08, mat='skin')
    b.chain([(.23, .0, .36, .175), (.265, -.03, .22, .150), (.275, -.04, .11, .125)], n=3, k=.05, mat='skin', **m); b.ball((.285, -.115, .075), (.130, .175, .078), k=.05, mat='skin', **m)
    c = Part('claw', voxel=.0048, tris=900); c.bones = ['foot', 'hand']
    for dx in (-.075, 0, .075): c.cone((.285 + dx, -.255, .072), (.285 + dx * 1.35, -.345, .028), .036, .006, k=.004, mat='claw', **m)
    a = Part('arm', voxel=.0066, tris=1100); a.bones = ['clav', 'arm', 'fore', 'hand']; a.chain([(.28, -.10, .92, .125), (.40, -.18, .81, .112), (.475, -.285, .68, .108), (.48, -.37, .60, .112)], n=4, k=.02, mat='skin', **m)
    for j in range(4):      # 腕の甲の氷の小札
        t = j / 3; a.ball((.425 + .110 * t, -.150 - .19 * t, .935 - .225 * t), (.100, .080, .045), rot(42, 32, 0), k=.004, mat='ice', **m)
    for dx, dz in ((-.080, .0), (-.005, .012), (.070, .0)): c.chain([(.48 + dx, -.445, .600 + dz, .040), (.478 + dx * 1.1, -.525, .565 + dz, .032), (.476 + dx * 1.1, -.590, .500 + dz, .005)], n=3, k=.004, mat='claw', **m)
    h = Part('head', voxel=.0060, tris=2200); h.bones = ['neck', 'head', 'jaw']
    h.ball((0, -.29, 1.185), (.285, .265, .245), mat='skin'); h.ball((.115, -.40, 1.095), (.145, .150, .120), k=.07, mat='skin', **m); h.cone((0, -.45, 1.115), (0, -.690, 1.075), .150, .082, k=.07, mat='skin'); h.ball((0, -.745, 1.098), (.060, .040, .046), k=.010, mat='nose')
    e = Part('ear', voxel=.0054, tris=760, bone='ear1')
    e.ball((.255, -.165, 1.505), (.098, .040, .205), rot(-6, 25, 0), mat='skin', **m); e.ball((.262, -.212, 1.500), (.066, .034, .160), rot(-6, 25, 0), cut=True, k=.018, mat='pink', **m)
    f = Part('helm', voxel=.0056, tris=900, bone='head')      # ひたいの氷のかぶと
    f.ball((0, -.300, 1.205), (.302, .285, .262), mat='ice'); f.ball((0, -.29, 1.185), (.284, .265, .243), k=.002, cut=True, mat='ice'); f.ball((0, -.66, 1.05), (.32, .30, .345), cut=True, k=.01, mat='ice'); f.box((0, -.2, .98), (.5, .5, .33), cut=True, k=.01, mat='ice')
    f.add(Crystal((0, -.385, 1.415), (0, -.60, 1), .20, .056, 3), k=.004, mat='ice'); f.add(Crystal((.078, -.345, 1.415), (.42, -.40, 1), .125, .040, 5), k=.004, mat='ice', **m)
    y = Part('eyes', voxel=.0036, tris=420, bone='head'); y.ball((.148, -.498, 1.205), (.062, .036, .074), rot(0, 0, 26), mat='eye', **m)
    t = Part('tail', voxel=.0060, tris=900); t.bones = ['hips', 'tail1', 'tail2']; q = [(.44, .36, .150), (.58, .27, .125), (.70, .205, .105), (.81, .170, .086), (.91, .155, .068), (1.0, .160, .050)]
    for j in range(5): (y0, z0, r0), (y1, z1, r1) = q[j], q[j + 1]; t.cone((0, y0, z0), (0, y1, z1), r0 * 1.0, r1 * 1.12, k=.004, mat='ice' if j % 2 == 0 else 'icel')
    t.add(Crystal((0, .99, .165), (0, 1, .25), .17, .052, 8), k=.004, mat='ice')
    o = Part('ball', voxel=.0095, tris=1300, bone='ball'); o.add(Orb(), mat='ice')
    for i, a0 in enumerate(range(0, 360, 40)):
        t0 = np.radians(a0 + 20); d = np.array([0, np.cos(t0), np.sin(t0)]); o.add(Crystal(np.array([0, 0, .64]) + d * .55, d, .17, .070, i), k=.004, mat='ice')
        for x0 in (.30,): d2 = np.array([.50, np.cos(t0 + .35) * .86, np.sin(t0 + .35) * .86]); o.add(Crystal(np.array([0, 0, .64]) + d2 * .55, d2, .14, .058, i + 9), k=.004, mat='ice', mirror=True)
    for p in (h, e, f, y): p.xf = ((0, -.16, 1.05), 1.13)
    return [s, k, b, a, c, h, e, f, y, t, o]


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def frozen(P, N, noise, c):
    """氷の面ごとに明るさを変え、奥に白いひびを見せる"""
    f = np.floor((N @ np.array([[.6, .3, .74], [-.7, .5, .5], [.2, -.9, .4]]).T + 1) * 3.2) / 6.4; v = (f @ [.5, .3, .2]); c = mix(c, 'icel', .85 * ss(.52, .78, v)); c = mix(c, 'iced', .75 * ss(.50, .28, v))
    q = np.c_[np.abs(P[:, 0]), P[:, 1:]]; cr = np.abs(noise(q * 7) - .5); c = mix(c, 'frost', .55 * ss(.020, .004, cr)); return mix(c, 'frost', .25 * ss(.6, .8, noise(q * 16)))


def paint(part, P, N, C_, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = np.c_[x, y, z]
    if part == 'shell':
        r, k, t, a = polar(P[:, 0], y, z); c = frozen(P, N, noise, C_); c = mix(c, 'iced', .55 * ss(.35, 1., t)); c = mix(c, 'frost', .9 * ss(.17, .09, t) * (a > -64) * (a < 120)); near = np.min(np.abs(a[:, None] - np.array(EDGES)[1:-1]), 1); c = mix(c, 'iced', ss(1.6, .9, near)); return mix(c, 'groove', .8 * ss(.94, .91, r))
    if part == 'ball':
        w = z - .64; t = (np.degrees(np.arctan2(w, y)) % 40) / 40; r = np.sqrt(x * x + y * y + w * w); c = frozen(P, N, noise, C_); c = mix(c, 'iced', .45 * ss(.6, .1, t) * ss(.66, .60, r)); c = mix(c, 'frost', .9 * ss(.86, .95, t) * ss(.68, .62, r)); return mix(c, 'frost', .8 * ss(.66, .75, r))
    if part == 'crystal':
        d = np.linalg.norm((q - C) / R, axis=1); c = frozen(P, N, noise, C_); c = mix(c, 'iced', .65 * ss(1.18, 1.0, d)); return mix(c, 'frost', .80 * ss(1.28, 1.62, d))
    if part in ('helm', 'tail') or part == 'arm': i = ss(.35, .15, np.minimum(np.abs(C_ - COL['ice']).sum(1), np.abs(C_ - COL['icel']).sum(1))); c = mix(C_, frozen(P, N, noise, C_), i)
    else: c, i = C_, np.zeros(len(P))
    if part == 'helm': return mix(c, 'frost', .8 * ss(1.50, 1.60, z) + .8 * ss(1.335, 1.315, z))
    if part == 'tail': return mix(c, 'frost', .8 * ss(1.06, 1.15, y))
    if part in ('body', 'arm', 'head'):
        n = noise(q * 30); s = mix(c, 'skind', .30 * ss(.55, .25, n)); s = mix(s, 'skind', .45 * ss(.1, -.7, N[:, 2]))
        if part == 'body': s = mix(s, 'belly', ss(1.04, .92, np.hypot(x / .325, (z - .62) / .40)) * ss(.0, -.16, y)); s = mix(s, 'skind', .35 * ss(.010, .004, np.abs((z - .40) % .11 - .055)) * ss(.98, .85, np.hypot(x / .315, (z - .66) / .37)) * ss(.0, -.16, y))
        if part == 'arm': s = mix(s, 'skind', .5 * ss(.62, .54, z))
        if part == 'head':
            nose = ss(.35, .15, np.abs(C_ - COL['nose']).sum(1)); s = mix(s, 'belly', ss(1.115, 1.065, z - .10 * ss(-.45, -.70, y)) * ss(-.22, -.34, y)); s = mix(s, 'pink', .9 * ss(.062, .025, np.hypot(x - .205, (z - 1.095) * 1.25)) * (y < -.3))
            mouth = np.abs(z - (1.028 + .30 * (x - .0) ** 1.4 + .02 * ss(.05, 0, x))); s = mix(s, 'nose', ss(.0085, .004, mouth) * ss(.150, .135, x) * ss(-.42, -.46, y)); s = mix(s, 'nose', nose); s = mix(s, 'white', nose * ss(.016, .008, np.hypot(P[:, 0] + .016, z - 1.118)))
        return mix(s, c, i)
    if part == 'ear': k = ss(.4, .15, np.abs(C_ - COL['pink']).sum(1)); return mix(mix(C_, 'skind', .5 * ss(1.60, 1.70, z)), 'pink', k)
    if part == 'claw': return mix(C_, 'icel', .7 * ss(.4, -.4, N[:, 2]))
    if part == 'eyes':
        u, v = x - .148, z - 1.205; c = mix(C_, 'iris', .95 * ss(.0, -.045, v) * ss(.050, .036, np.abs(u))); c = mix(c, 'white', ss(.0185, .014, np.hypot(u + .014, v - .026))); return mix(c, 'white', ss(.010, .006, np.hypot(u - .020, v + .024)))
    return c


def detail(part, HP, HN, Scales, noise):
    def f(q):
        n = len(q); r = np.full(n, .7); h = np.zeros(n)
        if part in ('shell', 'crystal', 'helm', 'ball'): r[:] = .14; h = .0012 * noise(np.c_[np.abs(q[:, 0]), q[:, 1:]] * 22)
        return h, np.ones(n), np.full(n, .5), r
    return f
