"""月兎・臼月(うすづき)。白い毛の月のウサギ。藍の羽織に金の月の紋、肩に大きな杵。体はハムと同じ。"""
import numpy as np
import hum as base
from sculpt import Blade, Cone, Part, _Mirror, rot
from sculpt import smoothstep as ss

NAME = 'hum_ssr'
MOTION = 'pestle'
CRISP = True
EXTRA = {'glow': .55, 'dim': .43}
SHADE = (.80, .82, .92)
CLEAR = {'floor': 1.}      # 技のとき足元に浮かぶ満月
LOOSE = 'floor'
PALETTE = {
    **base.PALETTE,
    # ハムの塗りをそのまま使い、色だけ月の白へ替える
    'skin': (226, 229, 242), 'apricot': (238, 240, 249), 'rust': (186, 192, 220), 'shade': (166, 173, 208),
    'cocoa': (112, 118, 160), 'mantle': (200, 206, 230), 'cream': (250, 249, 246), 'milk': (255, 255, 253), 'sand': (206, 209, 228),
    'rose': (222, 128, 152), 'petal': (240, 160, 178), 'blush': (232, 196, 212), 'berry': (196, 96, 126),
    'cap': (176, 183, 216), 'crown': (208, 213, 236), 'hair': (120, 130, 184), 'lock': (176, 186, 226), 'honey': (255, 226, 140),
    'iris': (176, 98, 10), 'pupil': (70, 34, 8), 'ruby': (240, 170, 30), 'shine': (255, 232, 120), 'claw': (96, 100, 140),
    'ink': (26, 26, 58),
    # 衣と杵
    'indigo': (30, 40, 104), 'night': (16, 20, 62), 'dusk': (66, 78, 160), 'gold': (236, 184, 66), 'moon': (255, 232, 150),
    'lining': (190, 44, 52), 'cord': (206, 40, 46), 'rope': (236, 222, 186), 'wood': (196, 140, 88), 'grain': (146, 94, 54), 'pale': (232, 194, 142),
}
COL = {k: np.array(v) / 255 for k, v in PALETTE.items()}
base.COL = COL

REV = np.array([-1, 1, 1])
SH, EL, WR = np.array([.228, .012, .817]), np.array([.395, -.045, .655]), np.array([.372, -.215, .660])   # 右腕(+X側に彫って反転する)
GRIP = np.array([.352, -.262, .672])
AX = np.array([.13, .60, .79]); AX /= np.linalg.norm(AX)           # 杵の柄の向き(肩ごしに後ろ上へ)
HEAD = GRIP + AX * 1.24                                            # 杵の頭の中心
U = np.array([.93, 0, .42]); U -= AX * (U @ AX); U /= np.linalg.norm(U)      # 杵の頭の軸。外の端が上がる
BONES = {
    **base.BONES,
    'armR': ('clavR', SH * REV, EL * REV), 'foreR': ('armR', EL * REV, WR * REV), 'handR': ('foreR', WR * REV, GRIP * REV),
    # 左を先に書く(左の骨は右へ鏡写しされるので、後に書いた右が残る)
    'floor': (None, (0, 0, 0), (0, 0, .1)),
    'toolL': ('handL', (.480, -.048, .498), (.480, -.248, .498)), 'toolR': ('handR', GRIP * REV, (GRIP + AX * .9) * REV),
}
BONE_R = {**base.BONE_R, 'tool': .06}
TEXEL = {**base.TEXEL, 'coat': 1.05, 'crest': 1.6, 'moon': 1.8}
mix = base.mix


def field(items, x, y, z):
    f = None
    for shape, k, _, cut in items:
        d = shape.dist(x, y, z)
        if f is None: f = d; continue
        k = max(k, 1e-4)
        if cut: g = np.maximum(k - np.abs(f + d), 0) / k; f = np.maximum(f, -d) + g * g * k * .25
        else: g = np.maximum(k - np.abs(f - d), 0) / k; f = np.minimum(f, d) - g * g * k * .25
    return f


def opening(z):
    """羽織の前の開き(中心からの幅)"""
    return np.interp(z, [.30, .45, .62, .78, .90, 1.0], [.185, .150, .120, .098, .085, .075])


def hem(x, y):
    """すそ。前は短く、後ろは長い"""
    return .385 - .075 * ss(-.10, .22, y)


class Coat:
    """体の形を少しふくらませた殻。前を開け、すそで切る"""
    def __init__(self, items): self.items = items

    def bounds(self): return np.array([-.50, -.40, .27]), np.array([.50, .42, 1.0])

    def dist(self, x, y, z):
        flare = .026 + .030 * ss(.70, .36, z)
        f = field(self.items, x, y, z) - flare
        d = np.maximum(f, -(f + .020))
        d = np.maximum(d, (hem(x, y) - z) * .9)
        d = np.maximum(d, z - .930 - .05 * ss(-.05, .10, y))
        return np.maximum(d, np.where(y < 0, opening(z) - np.abs(x), -.2))


class Sleeve:
    """ひじから先が広いそで。口は空いていて、下へ垂れる"""
    def __init__(self, a, b, c, r):
        self.a, self.b, self.c = (np.asarray(v, float) for v in (a, b, c)); self.r = r
        self.d = (self.c - self.b) / np.linalg.norm(self.c - self.b)

    def bounds(self):
        p = np.array([self.a, self.b, self.c]); return p.min(0) - .22, p.max(0) + .16

    def dist(self, x, y, z):
        r0, r1, r2 = self.r; low = 1. + .0 * z
        def body(q):
            up = Cone(self.a, self.b, r0 - q, r1 - q).dist(x, y, z); fz = np.where(z < self.c[2], .62, 1.)
            v = [(x - self.b[0]), (y - self.b[1]), (z - self.b[2])]; L = np.linalg.norm(self.c - self.b)
            t = np.clip(v[0] * self.d[0] + v[1] * self.d[1] + v[2] * self.d[2], 0, L * 1.6)
            p = [v[i] - self.d[i] * t for i in range(3)]
            lo = (np.sqrt(p[0]**2 + p[1]**2 + (p[2] * np.where(p[2] < 0, .66, 1.))**2) - (r1 + (r2 - r1) * t / L - q)) * .8
            k = .05; g = np.maximum(k - np.abs(up - lo), 0) / k
            return np.minimum(up, lo) - g * g * k * .25
        f = body(0); s = (x - self.c[0]) * self.d[0] + (y - self.c[1]) * self.d[1] + (z - self.c[2]) * self.d[2]
        hollow = np.maximum(body(.026), -s - .10)
        return np.maximum(np.maximum(f, s + .012), -hollow)


LA, LB, LC = (.215, .020, .835), (.375, .030, .735), (.462, -.002, .612)
RA, RB, RC = (.215, .010, .840), (.392, -.035, .690), (.378, -.170, .668)


def paw(name, only, at, d, side, palm):
    """丸い手。at=手のひらの中心、d=指の向き"""
    p = Part(name, voxel=.0042, tris=420, only=only, bone='hand')
    at, d, side, palm = (np.asarray(v, float) for v in (at, d, side, palm)); d /= np.linalg.norm(d)
    p.cone(at - d * .10, at, .060, .068); p.ball(at, .070, k=.03)
    for k in (-1, 0, 1):
        a = at + d * .040 + side * .042 * k
        p.chain([(*(a), .036), (*(a + d * .035 + palm * .022), .034), (*(a + d * .030 + palm * .062), .028)], n=3, k=.008)
    p.chain([(*(at + side * .055 - d * .01), .034), (*(at + side * .062 + palm * .045), .029), (*(at + side * .030 + palm * .075), .022)], n=3, k=.010)
    return p


def pestle():
    h = Part('shaft', voxel=.0050, tris=260, only='R', bone='tool')
    h.cone(GRIP - AX * .34, HEAD + AX * .275, .032, .040, mat='wood')
    h.ball(GRIP - AX * .34, .040, mat='gold', k=.004); h.ball(HEAD + AX * .280, .054, mat='gold', k=.004)
    m = Part('mallet', voxel=.0070, tris=820, only='R', bone='tool')
    # 真ん中がわずかにくびれた太い胴
    for s in (-1, 1):
        m.cone(HEAD, HEAD + U * s * .37, .182, .212, mat='wood', k=.02)
    for s in (-1, 1):
        m.add(Disc(HEAD + U * s * .495, U * s, .10, .34), cut=True, k=.012, mat='pale')
    b = Part('band', voxel=.0050, tris=640, only='R', bone='tool')
    for s in (-1, 1): b.add(Ring(HEAD + U * s * .322, U, .208, .019, .027), mat='gold', k=.004)
    r = Part('rope', voxel=.0050, tris=560, only='R', bone='tool')
    V, W = AX, np.cross(U, AX)
    for off in (-.060, .0, .060):
        t = np.linspace(0, 2 * np.pi, 25); rr = .200
        q = np.array([HEAD + U * off + (V * np.cos(a) + W * np.sin(a)) * rr for a in t])
        for a, c in zip(q[:-1], q[1:]): r.add(Cone(a, c, .031, .031), k=.004, mat='rope')
    return [h, m, b, r]


class Disc:
    """円柱(中心 c、軸 n、半分の厚み h、半径 r)"""
    def __init__(self, c, n, h, r): self.c, self.n, self.h, self.r = np.asarray(c, float), np.asarray(n, float) / np.linalg.norm(n), h, r

    def bounds(self): e = np.hypot(self.h, self.r); return self.c - e, self.c + e

    def parts(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]; t = x * self.n[0] + y * self.n[1] + z * self.n[2]
        return t, np.sqrt(np.maximum(x * x + y * y + z * z - t * t, 0))

    def dist(self, x, y, z): t, r = self.parts(x, y, z); return np.maximum(np.abs(t) - self.h, r - self.r)


class Ring(Disc):
    """帯の輪(半径 r、厚み w、半分の幅 h)"""
    def __init__(self, c, n, r, w, h): super().__init__(c, n, h, r + w); self.m, self.w = r, w

    def dist(self, x, y, z): t, r = self.parts(x, y, z); return np.maximum(np.abs(t) - self.h, np.abs(r - self.m) - self.w)


CRES = np.array([.150, -.172, 1.318]); CN = np.array([.45, -.80, .32]); CN /= np.linalg.norm(CN)      # 耳の付け根の三日月
CU = np.array([-.55, 0, .84]); CU -= CN * (CU @ CN); CU /= np.linalg.norm(CU)      # 三日月の口が開く向き


def parts():
    own = {p.name: p for p in base.parts()}
    body = own['body']; out = [p for k, p in own.items() if k != 'arms']
    torso = [i for i in body.items if not (i[3] and i[1] == .015)]
    c = Part('coat', voxel=.0062, tris=1900); c.bones = ['hips', 'spine', 'chest', 'clav', 'thigh']
    c.add(Coat(torso), mat='indigo', k=.004)
    # えり: 首のうしろから前の開きに沿う帯
    e = Part('collar', voxel=.0050, tris=560); e.bones = ['spine', 'chest', 'hips']
    e.chain([(.0, .150, .985, .030), (.085, .120, .985, .030), (.128, .030, .965, .028), (.112, -.075, .915, .022), (.106, -.160, .845, .017), (.112, -.222, .765, .011)],
            n=5, mat='gold', k=.012, mirror=True)
    # 胸のひもと房
    t = Part('tassel', voxel=.0040, tris=520, bone='spine')
    t.chain([(.112, -.215, .765, .011), (.060, -.262, .742, .012), (0, -.276, .728, .012)], n=4, mat='cord', k=.004, mirror=True)
    t.ball((0, -.285, .728), .030, mat='cord', k=.006)
    t.chain([(.0, -.292, .722, .010), (.018, -.318, .680, .011), (.024, -.334, .640, .010)], n=3, mat='cord', k=.004, mirror=True)
    t.cone((.024, -.335, .640), (.027, -.346, .572), .016, .023, mat='cord', k=.004, mirror=True)
    out += [c, e, t]
    for name, only, pts in (('sleeve', True, (LA, LB, LC)), ('sleeveR', 'R', (RA, RB, RC))):
        s = Part(name, voxel=.0056, tris=900, only=only); s.bones = ['clav', 'arm', 'fore']
        s.add(Sleeve(*pts, (.098, .104, .142)), mat='indigo', k=.004); out.append(s)
    out.append(paw('paw', True, (.492, -.030, .545), (.30, -.42, -.86), np.array([.0, -.88, .42]), np.array([-.95, .0, -.25])))
    side = AX; palm = np.array([-.25, -.55, -.10]) * 0 + np.cross(AX, np.array([1., 0, 0])); palm /= np.linalg.norm(palm)
    out.append(paw('pawR', 'R', GRIP + np.array([.058, .0, -.012]), (-.25, -.90, .30), side, np.array([-1., .0, .1])))
    out += pestle()
    k = Part('crest', voxel=.0028, tris=520, bone='head', only=True)
    k.add(Disc(CRES, CN, .014, .092), mat='gold', k=.004)
    k.add(Disc(CRES + CU * .036, CN, .06, .070), cut=True, k=.003, mat='gold')
    out.append(k)
    f = Part('floor', voxel=.014, tris=90, only=True, bone='floor'); f.add(Disc((0, 0, -.015), (0, 0, 1), .03, 1.15), mat='moon'); out.append(f)
    return out


def sheets(): return []


def shed(part, P, N): return N[:, 2] < .5 if part == 'floor' else None


displace = base.displace


def cloth(c, u, noise, P):
    """布の地。藍に、ごく細かい星くず"""
    n = noise(P * 9); c = mix(c, 'night', .45 * ss(.45, .85, n))
    s = noise(P * 58); return mix(c, 'moon', .85 * ss(.905, .935, s))


def moon(c, r, u, v):
    """満月の紋: 金の輪と、中に白い月、下に雲の筋。r=1 が外の縁"""
    c = mix(c, 'gold', ss(1.04, .98, r)); c = mix(c, 'night', ss(.90, .86, r)); c = mix(c, 'moon', ss(.78, .73, r))
    for k, (h, w) in enumerate(((-.18, .62), (-.40, .50))):
        bar = ss(.075, .045, np.abs(v - h - .03 * np.cos(u * 9 + k))) * ss(w + .03, w - .03, np.abs(u) + .0)
        c = mix(c, 'indigo', bar * ss(.78, .72, r))
    return c


def paint(part, P, N, C, noise):
    x, y, z = P.T
    if part == 'coat':
        c = mix(COL['indigo'], 'night', .55 * ss(.62, .92, z)); c = cloth(c, None, noise, P)
        h = z - hem(x, y)
        wave = .062 + .018 * np.cos(np.arctan2(x, -y) * 11); c = mix(c, 'dusk', .75 * ss(wave + .030, wave, h)); c = mix(c, 'moon', ss(.007, .003, np.abs(h - wave)))
        c = mix(c, 'gold', ss(.024, .019, h))
        front = y < 0; o = np.abs(x) - opening(z)
        c = mix(c, 'gold', ss(.030, .026, o) * front)
        r = np.hypot(x, z - .842) / .096; c = np.where(((y > .05) & (r < 1.05))[:, None], moon(c, r, x / .096, (z - .842) / .096), c)
        r = np.hypot(np.abs(x) - .182, z - .735) / .036; c = np.where((front & (r < 1.05))[:, None], mix(mix(c, 'gold', ss(1.04, .96, r)), 'indigo', ss(.60, .52, np.hypot(np.abs(x) - .194, z - .747) / .036)), c)
        inner = np.sum(N * np.c_[x, y * 1.0, np.zeros(len(P))], 1) < -.02
        return np.where(inner[:, None], COL['lining'] * (.75 + .25 * ss(.3, .6, z))[:, None], c)
    if part in ('sleeve', 'sleeveR'):
        a, b = np.array((LB, LC) if part == 'sleeve' else (RB, RC)); d = (b - a) / np.linalg.norm(b - a); s = (P - b) @ d
        c = cloth(mix(COL['indigo'], 'night', .35 * ss(.75, .90, z)), None, noise, P)
        c = mix(c, 'dusk', .7 * ss(-.085, -.055, s)); c = mix(c, 'moon', ss(.007, .003, np.abs(s + .085))); c = mix(c, 'gold', ss(-.040, -.034, s))
        q = P - a - np.outer((P - a) @ d, d); inner = np.sum(q * N, 1) < -.15 * np.linalg.norm(q, axis=1)
        return np.where(inner[:, None], COL['lining'], c)
    if part == 'floor':      # 満月: うすい海の模様と、外へ消えるかさ、細い金の輪
        r = np.hypot(x, y) / 1.15; sea = ss(.50, .68, noise(np.c_[x * 2.6, y * 2.6, 0 * z] + 3)) * ss(.60, .40, r); c = COL['moon'] * (.92 - .42 * sea)[:, None]
        c = np.where((r > .66)[:, None], COL['gold'] * (.55 * ss(1., .68, r) ** 1.6)[:, None], c); return mix(c, 'milk', ss(.014, .006, np.abs(r - .66))) * (1 - .8 * ss(.010, .004, np.abs(r - .80)) * 0)[:, None]
    if part == 'collar': return C
    if part in ('paw', 'pawR'): return mix(COL['skin'], 'milk', .6 * ss(-.3, .6, N[:, 2]))
    if part == 'mallet':
        q = P - HEAD; t = q @ U; r = np.linalg.norm(q - np.outer(t, U), axis=1)
        g = noise(np.c_[(q @ AX) * 26, (q @ np.cross(U, AX)) * 26, t * 2.2]); c = mix(COL['wood'], 'grain', .75 * ss(.45, .8, g)); c = mix(c, 'pale', .35 * ss(.5, .2, g))
        end = ss(.388, .394, np.abs(t)); ring = .5 + .5 * np.sin(r * 190 + 3 * g); face = mix(COL['pale'], 'wood', .45 * ring)
        face = mix(face, 'moon', ss(.136, .130, r)); face = mix(face, 'gold', ss(.010, .006, np.abs(r - .136)))
        return mix(c, face, end)
    if part == 'shaft':
        g = noise(np.c_[P @ np.cross(U, AX) * 60, P @ U * 60, P @ AX * 4]); return mix(C, 'grain', .5 * ss(.5, .8, g) * (C[:, 2] < .45))
    if part == 'rope':
        q = P - HEAD; t = q @ U; a = np.arctan2(q @ np.cross(U, AX), q @ AX); return mix(C, 'grain', .55 * ss(.35, .9, np.sin(a * 22 + t * 60)))
    if part in ('band', 'crest', 'tassel'): return C
    c = base.paint(part, P, N, C, noise)
    if part == 'head':      # 金の満月の瞳
        d = base.eyelids(x, z); on = ss(.0015, .0045, d) * ss(-.10, -.15, y); u, v = x - .112, z - 1.130
        r = np.hypot(u / .044, v / .047); e = mix(COL['milk'], 'shade', .5 * ss(1.135, 1.165, z)); g = mix(COL['ruby'], 'shine', ss(.012, -.034, v)); g = mix(g, 'iris', .75 * ss(.004, .032, v))
        g = mix(g, 'iris', ss(.78, .98, r)); g = mix(g, 'pupil', ss(1.1, .9, np.hypot(u / .012, v / .027))); g = mix(g, 'white', ss(.0100, .0072, np.hypot(u + .017, v - .016)))
        c = mix(c, mix(e, g, ss(1.03, .97, r)), on)
    return c


def detail(part, HP, HN, Scales, noise):
    if part in ('coat', 'sleeve', 'sleeveR', 'collar', 'mallet', 'shaft', 'band', 'rope', 'crest', 'tassel', 'paw', 'pawR'):
        def surface(q): return .0004 * (noise(q * 40) - .5), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .7)
        return surface
    return base.detail(part, HP, HN, Scales, noise)
