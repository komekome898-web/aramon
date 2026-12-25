"""探検の大型モンスターの共通の部品(岩の面・ひび・平たい羽・つる)。unebi yukizna doromag shidara が使う。"""
import numpy as np
from sculpt import Blade, spline
from sculpt import smoothstep as ss


def rgb(r, g, b): return np.array([r, g, b]) / 255


def mix(a, b, t):
    """a から b へ t(0-1)だけ寄せる"""
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def half(P): return np.c_[np.abs(P[:, 0]), P[:, 1:]]


def cracks(noise, q, size, w=.03):
    """ひび。1=ひびの上"""
    warp = q + .10 / size * np.c_[noise(q * size * 2.3), noise(q * size * 2.3 + 7), noise(q * size * 2.3 + 13)]
    return ss(w, w * .35, np.abs(noise(warp * size) - .5))


def rock(C, P, N, noise, dark, light, size=5.):
    """岩の面。割れた面ごとに明るさを変え、上を向いた角を明るくする"""
    q = half(P); f = noise(np.floor(N * 2.6) * 3.1 + 5); C = mix(C, dark, .55 * ss(.62, .30, f)); C = mix(C, light, .50 * ss(.55, .80, f))
    C = mix(C, dark, .60 * ss(.05, -.75, N[:, 2])); C = mix(C, light, .42 * ss(.45, .95, N[:, 2]))
    C = mix(C, dark, .50 * ss(.60, .30, noise(q * size * 3.7))); return mix(C, dark, .85 * cracks(noise, q, size, .022))


class Plumes:
    """平たい羽をならべた部品。1枚ずつの軸と幅を覚えておき、軸・しま・ふちを塗り分ける"""
    def __init__(self): self.f = []

    def add(self, part, root, tip, w, nor, bend=(0, 0, 0), h=.012, n=4, **kw):
        a, b = np.array(root, float), np.array(tip, float); c = (a + b) / 2 + np.array(bend, float); p = spline([a, c, b], n); L = len(p) - 1
        ws = [w * (.45 + .75 * ss(0, .35, i / L)) * (1 - .90 * ss(.62, 1., i / L)) for i in range(L + 1)]
        for i in range(L): part.add(Blade(p[i], p[i + 1], ws[i], ws[i + 1], h, h, nor), k=.003, **kw)
        nor = np.array(nor, float); d = (b - a) / np.linalg.norm(b - a); s = np.cross(d, nor); self.f.append((p, s / np.linalg.norm(s), w))

    def at(self, Q):
        """各点の (羽の番号, 根元からの割合0-1, 軸からの横の割合)"""
        best = np.full(len(Q), 9.); idx = np.zeros(len(Q), int); T = np.zeros(len(Q)); U = np.zeros(len(Q))
        for k, (p, s, w) in enumerate(self.f):
            L = len(p) - 1
            for i in range(L):
                d = p[i + 1] - p[i]; t = np.clip((Q - p[i]) @ d / (d @ d), 0, 1); r = Q - p[i] - t[:, None] * d; u = (r @ s) / w; e = np.linalg.norm(r - (r @ s)[:, None] * s * .75, axis=1); m = e < best
                best[m] = e[m]; idx[m] = k; T[m] = (i + t[m]) / L; U[m] = u[m]
        return idx, T, U


def vine(part, path, r, leaves=(), n=6, mat='vine', leaf='leaf', **kw):
    """つる1本と、そこから出る葉。leaves=[(割合, 向き, 長さ), …]"""
    s = spline([(*p, r) for p in path], n); part.chain([(*p, r) for p in path], n=n, k=.006, mat=mat, **kw)
    for t, d, ln in leaves:
        a = s[int(t * (len(s) - 1))][:3]; d = np.array(d, float); d /= np.linalg.norm(d); nor = np.cross(d, [d[1] + .3, -d[0], .2]); b = a + d * ln * .5; c = a + d * ln + np.array([0, 0, -.18 * ln])
        part.add(Blade(a, b, ln * .06, ln * .30, .009, .010, nor), k=.004, mat=leaf, **kw); part.add(Blade(b, c, ln * .30, ln * .03, .010, .006, nor), k=.004, mat=leaf, **kw)
