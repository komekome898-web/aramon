"""茸冠の森王モルドレア。朽ちた巨木の体に、光るきのこの冠をのせたプラント。苔のマントと根の足。"""
import numpy as np
from sculpt import Blade, Part, rot
from sculpt import smoothstep as ss

NAME = 'mordrea_ssr'
MOTION = 'treant'
CRISP = True
EXTRA = {'glow': .55, 'dim': .60, 'bound': 1.9}
SHADE = (.60, .62, .80)
LOOSE = 'spore.*'
PALETTE = {
    'bark': (122, 98, 78), 'barkd': (62, 46, 44), 'barkl': (186, 160, 124), 'wood': (214, 170, 108), 'hollow': (22, 18, 34), 'moss': (92, 134, 52), 'mossl': (164, 196, 82), 'mossd': (44, 76, 44),
    'cap': (92, 48, 156), 'capl': (176, 108, 226), 'capd': (48, 26, 100), 'glow': (120, 255, 214), 'glowl': (226, 255, 240), 'stem': (222, 214, 206), 'stemd': (150, 134, 160), 'shelf': (226, 142, 66), 'shelfl': (255, 224, 164),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}

# きのこ: (かさの中心, 半径, 高さ, 傾き(前後,左右), 柄の付け根, 柄の太さ)
KING = ((0, .02, 1.66), .47, .30, (6, 0), (0, .04, 1.02), .105)
DUKE = ((.50, -.05, 1.40), .275, .20, (4, 20), (.17, .02, 1.02), .062)
SMALL = [((.215, -.285, 1.245), .130, .115, (16, 12), (.16, -.17, 1.00), .034), ((.33, .24, 1.32), .165, .13, (-14, 14), (.17, .14, 1.02), .040), ((0, -.340, 1.215), .092, .090, (20, 0), (0, -.21, 1.02), .027), ((.40, -.225, 1.13), .080, .072, (10, 24), (.26, -.13, 1.0), .022)]

BONES = {
    'hips':    (None, (0, 0, .32), (0, 0, .62)),
    'spine':   ('hips', (0, 0, .62), (0, 0, 1.00)),
    'jaw':     ('hips', (0, -.27, .60), (0, -.36, .48)),
    'crest1':  ('spine', (0, .04, 1.02), (0, .03, 1.34)),
    'crest2':  ('crest1', (0, .03, 1.34), (0, .02, 1.80)),
    'ear1L':   ('spine', (.17, .02, 1.02), (.36, .0, 1.22)),
    'ear2L':   ('ear1L', (.36, .0, 1.22), (.52, -.05, 1.48)),
    'armL':    ('spine', (.28, .03, .88), (.60, .03, .74)),
    'foreL':   ('armL', (.60, .03, .74), (.80, -.17, .44)),
    'handL':   ('foreL', (.80, -.17, .44), (.84, -.30, .18)),
    'cape1':   ('spine', (0, .30, .92), (0, .42, .55)),
    'cape2':   ('cape1', (0, .42, .55), (0, .50, .16)),
    'thighL':  ('hips', (.16, .17, .24), (.29, .25, .14)),
    'shinL':   ('thighL', (.29, .25, .14), (.42, .35, .06)),
    'footL':   ('shinL', (.42, .35, .06), (.56, .44, .03)),
    'fthighL': ('hips', (.18, -.12, .25), (.29, -.19, .14)),
    'fshinL':  ('fthighL', (.29, -.19, .14), (.42, -.28, .06)),
    'ffootL':  ('fshinL', (.42, -.28, .06), (.60, -.38, .02)),
}
SPORE = [(-.62, -.42, .40), (.58, .30, .55), (.40, -.62, .35), (-.50, .48, .60), (.70, -.10, .95), (-.72, .05, .85)]      # 舞う胞子のかたまり
for _i, _p in enumerate(SPORE): BONES[f'drift{_i + 1}'] = (None, _p, (_p[0], _p[1], _p[2] + .1))
BONE_R = {'hips': .30, 'spine': .28, 'jaw': .08, 'crest1': .11, 'crest2': .40, 'ear1': .08, 'ear2': .24, 'arm': .10, 'fore': .10, 'hand': .12, 'cape1': .20, 'cape2': .20,
          'thigh': .11, 'shin': .09, 'foot': .08, 'fthigh': .12, 'fshin': .10, 'ffoot': .08}
TEXEL = {'trunk': 1.45, 'eyes': 1.4, 'king': 1.2, 'gill': 1.1, 'moss': .8, 'cape': .8}
mix = lambda c, color, t: c + ((COL[color] if isinstance(color, str) else color) - c) * np.clip(t, 0, 1)[:, None]
base = lambda name, P: COL[name] * np.ones((len(P), 1))
EYE = (.125, .775)


def grain(x, y, z):
    """ねじれながら登る幹のうね(左右対称)。0-1"""
    a = np.abs(np.arctan2(x, -y)); t = a * 1.0 + .42 * (z - .5)
    return np.abs(np.sin(t * 5.5 + .5 * np.sin(z * 7 + a * 2))) ** .7


class Trunk:
    """太い根張り、くびれ、張った肩、割れた切り口のある幹"""
    Z = [.12, .22, .34, .50, .66, .82, .95, 1.06, 1.20]; R = [.300, .370, .372, .338, .325, .345, .348, .318, .300]

    def bounds(self): return np.array([-.43, -.43, .10]), np.array([.43, .43, 1.22])

    def dist(self, x, y, z):
        rho = np.hypot(x, y); a = np.arctan2(x, -y); g = grain(x, y, z)
        r = np.interp(z, self.Z, self.R) * (1 + .028 * np.cos(a * 4 + 1)) + .024 * (g - .6)
        top = 1.06 + .055 * np.abs(np.sin(a * 3.5 + .4)) + .040 * np.abs(np.sin(a * 8))
        wall = np.maximum(rho - r, (r - .075) - rho); wall = np.where(z > .98, wall, rho - r)      # 切り口の中はうろ
        return np.maximum(np.maximum(wall * .72, (z - top) * .7), .15 - z)


class Cap:
    """きのこのかさ。上は丸く、ふちは少し巻いて波打つ。下は浅いくぼみ"""
    def __init__(self, c, r, h, tilt, *_): self.c, self.r, self.h, self.M = np.array(c), r, h, rot(tilt[0], tilt[1], 0).T

    def local(self, P): return (P - self.c) @ self.M.T

    def bounds(self): e = np.ones(3) * self.r * 1.16; return self.c - e, self.c + e

    def dist(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]; u, v, w = (self.M[i, 0] * x + self.M[i, 1] * y + self.M[i, 2] * z for i in range(3))
        rho = np.hypot(u, v); a = np.arctan2(u, -v); q = rho / (self.r * (1 + .022 * np.cos(a * 7) + .012 * np.cos(a * 11))); k = np.clip(q, 0, 1.2)
        up = self.h * (np.sqrt(np.maximum(1 - np.minimum(k, 1) ** 2.3, 0)) + .22 * np.exp(-(k / .28) ** 2)) - self.h * .16
        lo = -self.h * .16 + self.h * .24 * (1 - np.minimum(k, 1) ** 2) - self.h * .10 * ss(.75, 1., k)
        return np.maximum(np.maximum(w - up, lo - w) * .62, (q - 1) * self.r * .8) - .004


def stalk(p, m, **kw):
    c, r, h, tilt, b, w = m; b, e = np.array(b), np.array(c) + [0, 0, h * .04]; d = e - b; s = np.array([.0 if abs(c[0]) < .01 else .22, 0, -.12]) * np.linalg.norm(d) * .5
    p.chain([(*b, w * 1.30), (*(b + d * .35 + s), w), (*(b + d * .72 + s * .7), w * .92), (*e, w * 1.25)], n=4, k=.012, mat='stem', **kw)
    q = b + d * .66 + s * .7; p.ball(q, (w * 1.75, w * 1.75, w * .42), k=.018, mat='stem', **kw)      # つば


def parts():
    side = dict(mirror=True)
    t = Part('trunk', voxel=.0064, tris=3300); t.bones = ['hips', 'spine', 'jaw']; t.add(Trunk(), mat='bark')
    t.cone((.045, -.372, .825), (.235, -.318, .925), .042, .050, k=.035, mat='bark', **side); t.ball((.245, -.265, .66), (.060, .040, .080), k=.06, mat='bark', **side)      # まゆと頬のこぶ
    t.cone((0, -.31, .80), (0, -.475, .715), .062, .034, k=.045, mat='bark'); t.ball((0, -.476, .713), (.030, .014, .030), k=.004, mat='wood')      # 折れ枝の鼻
    t.ball((EYE[0] + .005, -.352, EYE[1] + .030), (.080, .072, .052), rot(0, -26, 0), cut=True, k=.016, mat='hollow', **side)
    t.ball((0, -.35, .520), (.185, .115, .088), cut=True, k=.012, mat='hollow'); t.ball((.155, -.32, .565), (.062, .10, .048), rot(0, -32, 0), cut=True, k=.012, mat='hollow', **side)
    for x, z, l in ((.045, .612, -.075), (.118, .625, -.062), (.085, .432, .060), (.158, .490, .045)): t.cone((x, -.335 + x * .25, z), (x * .98, -.352 + x * .30, z + l), .026, .003, k=.008, mat='wood', **side)
    e = Part('eyes', voxel=.0036, tris=260, bone='spine'); e.ball((EYE[0], -.312, EYE[1] + .010), (.036, .024, .024), rot(0, -26, 0), mat='glow', **side)
    f = Part('root', voxel=.0058, tris=900); f.bones = ['hips', 'fthigh', 'fshin', 'ffoot']
    f.chain([(.13, -.10, .32, .135), (.23, -.16, .20, .112), (.34, -.23, .095, .080), (.46, -.30, .060, .056), (.56, -.36, .038, .036), (.66, -.38, .030, .006)], n=4, k=.03, mat='bark')
    f.chain([(.36, -.24, .085, .050), (.40, -.35, .050, .036), (.41, -.45, .030, .006)], n=4, k=.03, mat='bark'); f.chain([(.10, -.16, .24, .085), (.12, -.29, .115, .060), (.17, -.40, .045, .038), (.17, -.50, .026, .006)], n=4, k=.03, mat='bark')
    r = Part('root', voxel=.0062, tris=640); r.bones = ['hips', 'thigh', 'shin', 'foot']
    r.chain([(.12, .13, .30, .120), (.24, .21, .17, .092), (.36, .30, .085, .064), (.48, .38, .048, .042), (.60, .45, .030, .006)], n=4, k=.03, mat='bark'); r.chain([(.24, .07, .24, .080), (.42, .06, .115, .054), (.55, .10, .050, .034), (.68, .09, .026, .006)], n=4, k=.03, mat='bark')
    a = Part('arm', voxel=.0058, tris=1700); a.bones = ['spine', 'arm', 'fore', 'hand']
    a.chain([(.23, .03, .86, .110), (.40, .06, .86, .088), (.58, .04, .755, .070), (.68, -.04, .62, .066), (.78, -.15, .47, .074), (.81, -.20, .385, .080)], n=5, k=.02, mat='bark')
    a.chain([(.57, .06, .77, .050), (.68, .13, .84, .030), (.74, .13, .95, .018), (.80, .17, 1.02, .004)], n=4, k=.02, mat='bark'); a.cone((.42, .06, .90), (.47, .02, 1.02), .036, .010, k=.03, mat='bark')
    for q in ([(.76, -.22, .36, .042), (.71, -.32, .26, .032), (.70, -.35, .15, .024), (.73, -.33, .06, .004)], [(.82, -.23, .35, .042), (.83, -.34, .24, .032), (.82, -.37, .12, .024), (.80, -.35, .03, .004)], [(.87, -.20, .36, .040), (.93, -.29, .27, .030), (.94, -.33, .16, .022), (.91, -.32, .07, .004)], [(.75, -.15, .42, .036), (.64, -.20, .36, .028), (.61, -.27, .29, .020), (.63, -.31, .22, .004)]): a.chain(q, n=4, k=.012, mat='bark')
    # 冠のきのこ。大きい王のかさ、左右の大きいかさ、まわりの小さいかさ
    s = Part('stalk', voxel=.0060, tris=900); s.bones = ['spine', 'crest1', 'crest2', 'ear1', 'ear2']
    stalk(s, KING); stalk(s, DUKE, mirror=True); [stalk(s, m, mirror=m[0][0] > .01) for m in SMALL]
    c1 = Part('king', voxel=.0070, tris=1300, bone='crest2'); c1.add(Cap(*KING), mat='cap')
    c2 = Part('duke', voxel=.0060, tris=1100, bone='ear2'); c2.add(Cap(*DUKE), mat='cap', mirror=True)
    c3 = Part('small', voxel=.0050, tris=1300, bone='spine'); [c3.add(Cap(*m), mat='cap', mirror=m[0][0] > .01, k=.002) for m in SMALL]
    # 体の横に段になって生えるさるのこしかけ
    h = Part('shelf', voxel=.0050, tris=620, bone='hips')
    for x, y, z, w in ((.335, -.150, .42, .105), (.345, -.075, .535, .080), (.350, .10, .46, .10), (.26, .285, .62, .11), (.20, .325, .50, .075)): h.ball((x, y, z), (w, w, w * .34), rot(0, 8, 0), k=.004, mat='shelf', **side)
    # 苔: 肩と幹の上をおおい、しずくのように垂れる
    m = Part('moss', voxel=.0078, tris=2300); m.bones = ['spine', 'arm']
    for i, d in enumerate(np.linspace(34, 180, 10)):
        o = np.array([np.sin(np.radians(d)), -np.cos(np.radians(d))]); l = .10 + .13 * ((i * 5) % 7) / 6 + (.08 if d > 90 else 0)
        m.ball((o[0] * .335, o[1] * .335, .985), (.090, .090, .058), k=.05, mat='moss', mirror=d < 179); m.cone((o[0] * .365, o[1] * .365, .965), (o[0] * .385, o[1] * .385, .965 - l), .048, .006, k=.035, mat='moss', mirror=d < 179)
    m.ball((.40, .06, .925), (.13, .085, .050), rot(0, 6, 0), k=.05, mat='moss', **side)
    for x, l in ((.34, .20), (.42, .28), (.50, .18)): m.cone((x, .02, .90), (x + .01, -.02, .90 - l), .036, .005, k=.03, mat='moss', **side)
    # 背のマント: 苔と蔦の長い房
    k = Part('cape', voxel=.0078, tris=1500); k.bones = ['spine', 'cape1', 'cape2']
    for x, zb, w in ((.0, .10, .085), (.105, .17, .080), (.205, .12, .078), (.295, .27, .070)):
        q = [np.array([x * (1 + .35 * u), .345 - x * x * .9 + .20 * u ** 1.3, .96 + (zb - .96) * u]) for u in (0, .33, .66, 1)]
        for j in range(3): k.add(Blade(q[j], q[j + 1], w * (1, 1.15, 1.0)[j], w * (1.15, 1.0, .25)[j], .024, .022 if j < 2 else .008, (0, 1, .3)), k=.020, mat='moss', mirror=x > 0)
    sp, g = [], np.random.default_rng(5)
    for i, c in enumerate(SPORE):
        q = Part(f'spore{i + 1}', voxel=.0050, tris=110, only=True, bone=f'drift{i + 1}'); sp.append(q)
        for _ in range(5): q.ball(np.array(c) + g.uniform(-.17, .17, 3), g.uniform(.011, .022), k=.001, mat='glowl')
    return [t, e, f, r, a, s, c1, c2, c3, h, m, k, *sp]


def sheets(): return []


def displace(part, P, N):
    if part in ('moss', 'cape'): x = np.abs(P[:, 0]); return .010 * np.sin(x * 60 + P[:, 2] * 25) * np.sin(P[:, 1] * 55 + P[:, 2] * 40)
    return np.zeros(len(P))


def capof(part, P):
    q = np.c_[np.abs(P[:, 0]), P[:, 1:]] if part != 'king' else P; ms = {'king': [KING], 'duke': [DUKE]}.get(part, SMALL); d = np.array([np.linalg.norm((q - np.array(m[0])) / m[1], axis=1) for m in ms]); i = d.argmin(0)
    L = np.zeros_like(P); r, h = np.array([m[1] for m in ms])[i], np.array([m[2] for m in ms])[i]
    for j, m in enumerate(ms): L = np.where((i == j)[:, None], Cap(*m).local(q), L)
    return L, r, h, i


def bark(P, N, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; g = grain(x, y, z); f = noise(np.c_[x * 26, y * 26, z * 6]); c = mix(base('bark', P), 'barkd', .85 * ss(.42, .08, g)); c = mix(c, 'barkl', .60 * ss(.72, 1., g) * ss(.35, .7, f)); return mix(c, 'barkd', .5 * ss(.42, .25, f))


def paint(part, P, N, C, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = np.c_[x, y, z]; n = noise(q * 9)
    if part in ('trunk', 'root', 'arm'):
        c = bark(P, N, noise); up = N[:, 2]
        if part == 'arm': u = noise(np.c_[x * 22, y * 22, z * 14]); c = mix(mix(base('bark', P), 'barkd', .8 * ss(.50, .30, u)), 'barkl', .6 * ss(.55, .8, u)); c = mix(c, 'barkd', .75 * ss(.30, .05, z))
        if part == 'root': c = mix(c, 'barkd', .45 * ss(.22, .02, z))
        c = mix(c, 'moss', .9 * ss(.50, .68, .55 * n + .45 * np.clip(up, 0, 1) + (.12 if part != 'arm' else .03) * ss(.5, .15, z))); c = mix(c, 'mossl', .5 * ss(.70, .85, .55 * n + .45 * np.clip(up, 0, 1)))
        if part == 'trunk':
            d = np.array([np.abs(C - COL[k]).sum(1) for k in ('hollow', 'wood')]); hol = ss(.35, .10, d[0]); c = mix(c, 'hollow', hol); c = mix(c, 'glow', .60 * hol * ss(-.27, -.20, y) * (z < .7)); c = mix(c, 'wood', ss(.30, .10, d[1])); c = mix(c, 'barkd', .6 * ss(.30, .10, d[1]) * ss(.012, .004, np.abs(np.hypot(x, z - .713) - .016)) * (y < -.45))
            c = mix(c, 'wood', .8 * ss(1.045, 1.075, z) * ss(.33, .30, np.hypot(x, y))); c = mix(c, 'hollow', ss(.27, .24, np.hypot(x, y)) * (z > .9))
            a = np.abs(np.arctan2(x, -y)); vein = np.abs(noise(np.c_[x * 7, y * 7, z * 5] + 4) - .5); c = mix(c, 'glow', .85 * ss(.012, .004, vein) * ss(.55, .3, z) * ss(-.0, .3, z) * (1 - hol))      # 幹を伝う光る菌糸
        return c
    if part == 'eyes': return mix(C, 'glowl', ss(.022, .012, np.hypot(x - EYE[0], z - EYE[1] - .010)))
    if part == 'stalk':
        a = np.arctan2(P[:, 0], -y); c = mix(C, 'stemd', .7 * ss(1.35, 1.02, z)); return mix(c, 'stemd', .5 * ss(.62, .75, noise(np.c_[x * 40, y * 40, z * 5])))
    if part in ('king', 'duke', 'small'):
        L, r, h, i = capof(part, P); rho = np.hypot(L[:, 0], L[:, 1]) / r; a = np.arctan2(L[:, 0], -L[:, 1]); under = ss(-.02, -.22, (N @ np.eye(3))[:, 2]) * ss(.03, -.01, L[:, 2] / h + .02) + 0
        under = np.maximum(under, ss(.0, -.12, L[:, 2] / h + .06) * (N[:, 2] < .0)); c = mix(base('cap', P), 'capl', .75 * ss(.55, .10, rho)); c = mix(c, 'capd', .8 * ss(.62, .95, rho)); c = mix(c, 'capl', .25 * ss(.5, .8, noise(q * [20, 20, 20])))
        k = 5 if part != 'small' else 4
        for ring, cnt, s in ((.0, 1, .17), (.46, k, .125), (.80, k * 2 - 1, .080)):      # 光る斑点
            sect = 2 * np.pi / cnt; aa = (a + ring * 3 + sect / 2) % sect - sect / 2; d = np.hypot(rho - ring, aa * max(ring, .0)) if ring else rho; wob = s * (.86 + .28 * noise(q * 30)); c = mix(c, 'glow', ss(wob + .035, wob, d) * (1 - under)); c = mix(c, 'glowl', .85 * ss(wob * .8, wob * .4, d) * (1 - under))
        c = mix(c, 'glow', .9 * ss(.965, 1.0, rho) * (1 - under)); gill = np.abs(np.sin(a * (34 if part == 'king' else 24 if part == 'duke' else 16))); g = mix(base('glow', P), 'glowl', .6 * gill); g = mix(g, 'cap', .55 * ss(.35, .05, gill)); g = mix(g, 'cap', .5 * ss(.45, .2, rho)); return mix(c, g, under)
    if part == 'shelf': r = N[:, 2]; c = mix(C, 'shelfl', .8 * ss(.0, -.5, r)); w = np.abs(np.sin(np.hypot(x, y) * 75)); c = mix(c, 'barkd', .40 * w * ss(.1, .5, r)); return mix(c, 'shelfl', .8 * ss(.45, .1, np.abs(r)))
    if part in ('moss', 'cape'):
        f = noise(np.c_[x * 34, y * 34, z * 12]); c = mix(C, 'mossd', .75 * ss(.50, .28, f)); c = mix(c, 'mossl', .75 * ss(.52, .75, f)); c = mix(c, 'mossd', .6 * ss(.70, .25, z) if part == 'cape' else .35 * ss(.95, .75, z)); s = noise(q * 26 + 9); return mix(c, 'glow', .95 * ss(.78, .82, s))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        n = len(q); x = np.abs(q[:, 0]); h = np.zeros(n); r = np.full(n, .8)
        if part in ('trunk', 'root'): h = .007 * grain(x, q[:, 1], q[:, 2]) + .006 * noise(np.c_[x * 40, q[:, 1] * 40, q[:, 2] * 9]) + .004 * noise(np.c_[x * 90, q[:, 1] * 90, q[:, 2] * 22])
        elif part == 'arm': h = .014 * noise(np.c_[x * 34, q[:, 1] * 34, q[:, 2] * 15])
        elif part in ('moss', 'cape'): h = .008 * noise(np.c_[x * 40, q[:, 1] * 40, q[:, 2] * 18])
        elif part in ('king', 'duke', 'small'): r[:] = .25; h = .0015 * noise(q * 20)
        return h, np.ones(n), np.full(n, .5), r
    return f
