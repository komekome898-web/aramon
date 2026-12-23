"""距離場(SDF)でモンスターの形を彫る部品。

「丸い棒」と「楕円の塊」をなめらかに足し引きして体を作り、三角形の網へ変える。
座標は Blender と同じ: +X=モンスターの左 / -Y=正面 / +Z=上。単位は体高が約2。
mirror=True の部品は X を反転したものも同時に置く。
"""
import numpy as np
from skimage import measure

F32 = np.float32


def rot(rx=0, ry=0, rz=0):
    """度。X→Y→Z の順に回す行列"""
    a, b, c = np.radians([rx, ry, rz])
    X = np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    Y = np.array([[np.cos(b), 0, np.sin(b)], [0, 1, 0], [-np.sin(b), 0, np.cos(b)]])
    Z = np.array([[np.cos(c), -np.sin(c), 0], [np.sin(c), np.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def spline(pts, n=8):
    """点列をなめらかにつなぐ(Catmull-Rom)。pts は (点数, 列数) で、太さも一緒に補間できる"""
    p = np.asarray(pts, float)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(p[-1])
    return np.array(out)


class Cone:
    """両端の太さが違う丸い棒"""
    def __init__(self, a, b, ra, rb):
        self.a, self.b = np.asarray(a, float), np.asarray(b, float)
        self.ra, self.rb = ra, rb

    def bounds(self):
        r = max(self.ra, self.rb)
        return np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r

    def dist(self, x, y, z):
        d = self.b - self.a
        L = max(float(d @ d), 1e-9)
        t = ((x - self.a[0]) * d[0] + (y - self.a[1]) * d[1] + (z - self.a[2]) * d[2]) / L
        t = np.clip(t, 0, 1)
        q = np.sqrt((x - self.a[0] - t * d[0]) ** 2 + (y - self.a[1] - t * d[1]) ** 2 + (z - self.a[2] - t * d[2]) ** 2)
        return q - (self.ra + (self.rb - self.ra) * t)


class Ball:
    """傾けられる楕円の塊"""
    def __init__(self, c, r, R=None):
        self.c, self.r = np.asarray(c, float), np.asarray(r, float) * np.ones(3)
        self.R = np.eye(3) if R is None else R

    def bounds(self):
        e = np.sqrt(((self.R * self.r) ** 2).sum(1))
        return self.c - e, self.c + e

    def dist(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]
        M = self.R.T
        u = [(M[i, 0] * x + M[i, 1] * y + M[i, 2] * z) / self.r[i] for i in range(3)]
        k0 = np.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2) + 1e-9
        k1 = np.sqrt(sum((u[i] / self.r[i]) ** 2 for i in range(3))) + 1e-9
        return k0 * (k0 - 1) / k1


class Blade:
    """平たい棒。side の向きに幅 w、nor の向きに厚み h。髪の束や布の帯に"""
    def __init__(self, a, b, wa, wb, ha, hb, nor):
        self.a, self.b = np.asarray(a, float), np.asarray(b, float); self.w, self.h = (wa, wb), (ha, hb)
        d = self.b - self.a; self.L = float(np.linalg.norm(d)) + 1e-9; self.d = d / self.L
        n = np.asarray(nor, float); n = n - self.d * (n @ self.d); self.n = n / (np.linalg.norm(n) + 1e-9); self.s = np.cross(self.d, self.n)

    def bounds(self):
        r = max(*self.w, *self.h); return np.minimum(self.a, self.b) - r, np.maximum(self.a, self.b) + r

    def dist(self, x, y, z):
        x, y, z = x - self.a[0], y - self.a[1], z - self.a[2]; dot = lambda v: x * v[0] + y * v[1] + z * v[2]
        e = dot(self.d); t = np.clip(e / self.L, 0, 1); w = self.w[0] + (self.w[1] - self.w[0]) * t; h = self.h[0] + (self.h[1] - self.h[0]) * t
        u, v, q = dot(self.s) / w, dot(self.n) / h, (e - t * self.L) / h
        k0 = np.sqrt(u * u + v * v + q * q) + 1e-9; k1 = np.sqrt((u / w) ** 2 + (v / h) ** 2 + (q / h) ** 2) + 1e-9
        return k0 * (k0 - 1) / k1


class Box:
    """角を丸めた箱"""
    def __init__(self, c, half, R=None, round=0.01):
        self.c, self.h = np.asarray(c, float), np.asarray(half, float)
        self.R = np.eye(3) if R is None else R
        self.rd = round

    def bounds(self):
        e = (np.abs(self.R) * self.h).sum(1)
        return self.c - e, self.c + e

    def dist(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]
        M = self.R.T
        q = [np.abs(M[i, 0] * x + M[i, 1] * y + M[i, 2] * z) - (self.h[i] - self.rd) for i in range(3)]
        out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
        return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - self.rd


class Block:
    """面取りした岩のかたまり。taper=(x,y) は上の面の広さの割合、chip は角の欠け方(0-1)、seed で欠け方が変わる"""
    def __init__(self, c, half, R=None, taper=(1, 1), chip=.25, seed=0):
        self.c, self.h = np.asarray(c, float), np.asarray(half, float)
        self.R = np.eye(3) if R is None else R
        rng = np.random.default_rng(seed)
        h, pl = self.h, []
        for s in (1, -1):
            pl.append(((0, 0, s), h[2]))
            for i in (0, 1):                      # 側面: 上と下で広さが違う
                top, bot = h[i] * min(1, taper[i]), h[i] * min(1, 1 / taper[i])
                n = np.zeros(3); n[i] = s * 2 * h[2]; n[2] = bot - top
                L = np.linalg.norm(n); pl.append((n / L, (top + bot) / 2 * 2 * h[2] / L))
        for a, b in ((0, 1), (0, 2), (1, 2)):     # 辺と角を斜めに落とす
            for sa in (1, -1):
                for sb in (1, -1):
                    n = np.zeros(3); n[a], n[b] = sa / h[a], sb / h[b]; n += rng.normal(0, .12, 3) / h
                    L = np.linalg.norm(n); pl.append((n / L, (2 - chip * rng.uniform(.6, 1.5)) / L))
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    n = np.array([sx, sy, sz]) / h; L = np.linalg.norm(n)
                    pl.append((n / L, (3 - chip * rng.uniform(1.6, 3.2)) / L))
        self.pl = pl

    def bounds(self):
        e = (np.abs(self.R) * self.h * 1.02).sum(1)
        return self.c - e, self.c + e

    def dist(self, x, y, z):
        x, y, z = x - self.c[0], y - self.c[1], z - self.c[2]
        M = self.R.T
        u = [M[i, 0] * x + M[i, 1] * y + M[i, 2] * z for i in range(3)]
        d = None
        for n, o in self.pl:
            v = n[0] * u[0] + n[1] * u[1] + n[2] * u[2] - o
            d = v if d is None else np.maximum(d, v)
        return d


class _Mirror:
    def __init__(self, s): self.s = s

    def bounds(self):
        lo, hi = self.s.bounds()
        return np.array([-hi[0], lo[1], lo[2]]), np.array([-lo[0], hi[1], hi[2]])

    def dist(self, x, y, z): return self.s.dist(-x, y, z)


class Part:
    """ひとつながりの皮。体・あご・角 のように分けて彫る。
    voxel が細かさ、tris が仕上がりの三角形の数(遠くで使う軽い版は別に作る)"""
    def __init__(self, name, voxel=0.008, tris=2000, bone=None, only=False, soft=.012):
        self.soft = soft  # 重なる色の境目のぼけ幅。薄い服を重ねるときは小さく
        self.only = only  # True=鏡写しにしない(頭の片側の花など)。'R'=+X側に彫って、右側だけに出す(右手の武器)
        self.name, self.voxel, self.tris, self.bone = name, voxel, tris, bone
        self.items = []   # (形, なじませ幅, 色名, 削るか)
        self.xf = None    # (中心, 倍率): 彫り終えた形をまとめて拡大する(頭だけ大きくする等)

    def add(self, shape, k=0.03, mat='skin', mirror=False, cut=False):
        self.items.append((shape, k, mat, cut))
        if mirror: self.items.append((_Mirror(shape), k, mat, cut))
        return self

    def cone(self, a, b, ra, rb, **kw): return self.add(Cone(a, b, ra, rb), **kw)

    def ball(self, c, r, R=None, **kw): return self.add(Ball(c, r, R), **kw)

    def box(self, c, h, R=None, round=0.01, **kw): return self.add(Box(c, h, R, round), **kw)

    def block(self, c, h, R=None, taper=(1, 1), chip=.25, seed=0, **kw): return self.add(Block(c, h, R, taper, chip, seed), **kw)

    def chain(self, pts, n=6, **kw):
        """pts=[(x,y,z,太さ),…] をなめらかな1本に"""
        s = spline(pts, n)
        for p, q in zip(s[:-1], s[1:]):
            self.add(Cone(p[:3], q[:3], max(p[3], 1e-3), max(q[3], 1e-3)), **kw)
        return self

    def mesh(self, half=False):
        """half=True は左半分(x>=0)だけ。左右対称の体は半分だけ作って鏡写しにする"""
        h = self.voxel
        pos = [i for i in self.items if not i[3]]
        lo = np.min([i[0].bounds()[0] for i in pos], 0) - 4 * h
        hi = np.max([i[0].bounds()[1] for i in pos], 0) + 4 * h
        if half: lo[0] = max(lo[0], 0.0)
        n = np.ceil((hi - lo) / h).astype(int) + 1
        far = F32(0.2)
        F = np.full(n, far, F32)
        ax = [(lo[i] + h * np.arange(n[i])).astype(F32) for i in range(3)]
        for shape, k, _, cut in self.items:
            a, b = shape.bounds()
            pad = k + 3 * h
            i0 = np.clip(np.floor((a - pad - lo) / h).astype(int), 0, n)
            i1 = np.clip(np.ceil((b + pad - lo) / h).astype(int) + 1, 0, n)
            if (i1 <= i0).any(): continue
            sl = tuple(slice(p, q) for p, q in zip(i0, i1))
            x, y, z = (ax[0][sl[0]][:, None, None], ax[1][sl[1]][None, :, None], ax[2][sl[2]][None, None, :])
            d = np.minimum(shape.dist(x, y, z), 0.2).astype(F32)
            f = F[sl]
            kk = max(k, 1e-4)
            if cut:
                g = np.maximum(kk - np.abs(f + d), 0) / kk
                F[sl] = np.maximum(f, -d) + g * g * kk * 0.25
            else:
                g = np.maximum(kk - np.abs(f - d), 0) / kk
                F[sl] = np.minimum(f, d) - g * g * kk * 0.25
        v, t, _, _ = measure.marching_cubes(F, 0.0, spacing=(h, h, h))
        return v + lo, t

    def material_weights(self, P, names):
        """各頂点がどの色の部品にどれだけ近いか"""
        W = np.zeros((len(P), len(names))); soft = self.soft
        x, y, z = P.T
        for shape, k, mat, cut in self.items:
            if cut and mat == 'skin': continue
            d = shape.dist(x, y, z)
            # けずった面は、けずった道具の色にする(元のかたまりの中なので、強く勝たせないと地の色に負ける)
            W[:, names.index(mat)] += 400 * np.exp(-(d / (0.004 + 0.32 * k)) ** 2) if cut else np.exp(-np.clip(d, -0.05, 1) / soft)
        return W / (W.sum(1, keepdims=True) + 1e-30)


def tuft(p, a, d, ln, r, bend=(0, 0, -.35), **kw):
    """毛束: 付け根 a から d の向きへ ln の長さで、先へ細く曲がる"""
    a, d, b = np.array(a, float), np.array(d, float), np.array(bend, float); d /= np.linalg.norm(d)
    q = [(*(a - d * r * .8), r), (*(a + d * ln * .45 + b * ln * .10), r * .72), (*(a + d * ln + b * ln * .42), .003)]
    p.chain(q, n=3, **kw)


def feather(p, d, side, ln, w, tip=.35):
    """羽1枚の左右の縁。付け根 p から d の向きへ長さ ln、side の向きへ幅 w。build.py の sheets() の a / b に渡す"""
    p, d, s = (np.array(v, float) for v in (p, d, side)); d /= np.linalg.norm(d); s -= d * (s @ d); s /= np.linalg.norm(s)
    line = lambda k: [tuple(p + s * k * w * .35), tuple(p + d * ln * .35 + s * k * w * .95), tuple(p + d * ln * (1 - tip * .5) + s * k * w * .75), tuple(p + d * ln + s * k * w * .06)]
    return dict(a=line(-1), b=line(1), top=None, scallop=0)


def normals(v, t):
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    n = np.zeros_like(v)
    for i in range(3): np.add.at(n, t[:, i], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
