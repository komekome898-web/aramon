#!/usr/bin/env python3
"""モンスターの設計図(species/<属性>.py)から、ゲーム用の3Dモデル models/<属性>.glb を作る。

    python3 tools/mon3d/build.py fire            1体を作る
    python3 tools/mon3d/build.py --all           全部作り直す
    python3 tools/mon3d/build.py fire --tex 512  テクスチャを軽くする

流れ: 形を彫る → 細かい網を軽い網へ減らす → 展開 → 細部(うろこ・陰・色)を画像へ焼く
     → 骨と重みを付ける → 遠く用の軽い網も入れて書き出す
必要な物: pip install -r tools/mon3d/requirements.txt
"""
import argparse
import re, ctypes, importlib, io, json, struct, sys, time
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE), str(HERE / 'species'), str(HERE / 'species/v1')]   # v1 = 磨く前の素体の設計図。それを土台にしたSSRスキンが使う
import face3d  # noqa: E402
import surface  # noqa: E402
from sculpt import Part, normals, spline, smoothstep as ss  # noqa: E402

BONE_SOFT = 0.16      # 関節のなじみ幅(骨の太さに対する割合)
FACE_TRIS = 360           # 顔の彫りのために足す面の数
FACE_TEXEL = 1.35         # 顔の正面の絵の細かさ(その部品の細かさに対する倍率)
LOD1_RATIO = 0.30     # 遠く用の網の割合
FUR_MAX = .08             # 毛の長さの入れ物の上限(モデル単位)。mon3d_surface.js と同じ値


# ---------------------------------------------------------------- 模様の部品
class Noise:
    """なめらかな3次元ノイズ(0-1)"""
    def __init__(self, seed=7):
        self.g = np.random.default_rng(seed).random((32, 32, 32))

    def __call__(self, p):
        i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f)
        out = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                    out = out + w * self.g[(i[:, 0] + dx) % 32, (i[:, 1] + dy) % 32, (i[:, 2] + dz) % 32]
        return out


def scatter(P, radius, seed=3):
    """表面の点から、場所ごとの間隔 radius を保って種を撒く(うろこの中心)"""
    rng = np.random.default_rng(seed)
    order = rng.permutation(len(P))[:120000]
    cell = float(radius.max())
    grid, keep = {}, []
    for i in order:
        c = tuple(np.floor(P[i] / cell).astype(int)); r2 = radius[i] ** 2; ok = True
        for a in range(-1, 2):
            for b in range(-1, 2):
                for d in range(-1, 2):
                    for j in grid.get((c[0] + a, c[1] + b, c[2] + d), ()):
                        e = P[i] - P[j]
                        if e @ e < r2: ok = False; break
                    if not ok: break
                if not ok: break
            if not ok: break
        if ok: grid.setdefault(c, []).append(i); keep.append(i)
    return np.array(keep)


class Scales:
    """うろこ。中心が盛り上がり、境目がくぼむ高さの場"""
    def __init__(self, P, radius):
        k = scatter(P, radius)
        self.p, self.r = P[k], radius[k]
        self.tree = cKDTree(self.p)
        self.tone = np.random.default_rng(5).random(len(k))

    def __call__(self, Q):
        d, i = self.tree.query(Q, k=2, workers=-1)
        r = self.r[i[:, 0]]
        edge = (d[:, 1] - d[:, 0]) / r
        dome = 1 - np.clip(d[:, 0] / r, 0, 1) ** 2
        return (.55 * ss(0, .35, edge) + .45 * dome * ss(0, .3, edge)) * r, ss(0, .28, edge), self.tone[i[:, 0]]


# ---------------------------------------------------------------- 形
def resample(line, n):
    s = spline(line, 16)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(s, axis=0), axis=1))]
    u = np.linspace(0, d[-1], n)
    return np.stack([np.interp(u, d, s[:, i]) for i in range(3)], 1)


def build_sheet(s):
    """膜。表と裏を別の面にして、色を分けられるようにする"""
    nu, nv = s['res']; N = 64
    A, B = resample(s['a'], N), resample(s['b'], N)
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij')
    t = v * (1 - s['scallop'] * np.sin(np.pi * u))
    at = lambda L, t: np.stack([np.interp(t * (N - 1), np.arange(N), L[:, i]) for i in range(3)], -1)
    g = at(A, t) * (1 - u)[..., None] + at(B, t) * u[..., None]
    if s['top']:
        T = resample(s['top'], N)
        g += (at(T, u) - (A[0] * (1 - u[..., None]) + B[0] * u[..., None])) * (1 - t)[..., None]
    f = np.array(s['facing'], float)
    g += f * (s['sag'] * np.sin(np.pi * u) * np.sin(np.pi * t * .9))[..., None]
    P = g.reshape(-1, 3); I = np.arange(nu * nv).reshape(nu, nv)
    a, b, c, d = (I[:-1, :-1].ravel(), I[1:, :-1].ravel(), I[1:, 1:].ravel(), I[:-1, 1:].ravel())
    T = np.r_[np.c_[a, b, c], np.c_[a, c, d]]
    n = normals(P, T)
    if (n @ f).mean() < 0: T = T[:, ::-1]; n = -n
    uv = np.c_[u.ravel(), t.ravel()]
    return P, T, n, uv


def apply_xf(P, xf):
    return P if xf is None else np.array(xf[0]) + (P - np.array(xf[0])) * xf[1]


def undo_xf(P, xf):
    return P if xf is None else np.array(xf[0]) + (P - np.array(xf[0])) / xf[1]


def simplify(v, t, target):
    import pyfqmr
    v2, t2 = v, t
    for ag in (4, 6, 8, 10):          # 角ばった形は1回では減りきらないので、目標に届くまで強める
        m = pyfqmr.Simplify(); m.setMesh(v2, t2)
        m.simplify_mesh(target_count=target, aggressiveness=ag, preserve_border=False, verbose=False)
        v2, t2, _ = m.getMesh()
        if len(t2) <= target * 1.1: break
    return v2, t2


def sculpt(sp, log):
    """部品ごとに 細かい網(焼き付けの元)と軽い網を作る。x>=0 の半分だけ"""
    out, noise, names = [], Noise(), list(sp.PALETTE)
    pal = np.array([sp.PALETTE[k] for k in names]) / 255
    for p in sp.parts():
        v, t = p.mesh(half=not p.only)
        n = normals(v, t)
        C = sp.paint(p.name, v, n, p.material_weights(v, names) @ pal, noise)
        fc = face3d.of(sp.__name__, p.name)
        hv = v + n * (sp.displace(p.name, v, n) + (face3d.relief(fc, v, n) if fc else 0))[:, None]
        # 正中線(x=0)の縁は動かさない = 左右を合わせたときにすき間が出ない
        seam = (v[:, 0] < p.voxel * .5) & (not p.only)
        hv[seam, 0] = 0
        if hasattr(sp, 'shed'):      # 見せない面(膜の内側・床の光の裏)を捨てて1枚にする
            off = sp.shed(p.name, v, n)
            if off is not None: t = t[~off[t].any(1)]
        lv, lt = simplify(hv, t, (p.tris if p.only else p.tris // 2) + (FACE_TRIS if fc and p.only else FACE_TRIS // 2 if fc else 0))
        if seam.any():
            near = lv[:, 0] < p.voxel * 1.2
            lv[near, 0] = 0
        hn = normals(hv, t)
        hn[seam, 0] = 0; hn /= np.linalg.norm(hn, axis=1, keepdims=True) + 1e-12
        crisp = (lambda q, m, p=p: sp.paint(p.name, q, m, p.material_weights(q, names) @ pal, noise)) if getattr(sp, 'CRISP', False) else None
        out.append(dict(name=p.name, kind='solid', repaint=crisp, only=p.only, bones=getattr(p, 'bones', None), bone=p.bone, xf=p.xf,
                        hv=hv, ht=t, hn=hn, hc=np.clip(C, 0, 1), lv=lv, lt=lt))
        log(f'  {p.name}: {len(t)} → {len(lt)}')
    for s in sp.sheets():
        P, T, n, uv = build_sheet(s)
        for side, off, col in (('out', .0035, s['out']), ('in', -.0035, s['inn'])):
            sg = 1 if side == 'out' else -1
            out.append(dict(name=s['name'], kind='sheet', only=s.get('only', False), side=side, bones=s.get('bones'), bone=s.get('bone'), xf=s.get('xf'),
                            lv=P + n * off, lt=T if sg > 0 else T[:, ::-1], ln=n * sg, suv=uv,
                            col=np.array(sp.PALETTE[col]) / 255))
        log(f'  {s["name"]}: {len(T) * 2}')
    return out


# ---------------------------------------------------------------- 骨
def expand_bones(sp):
    B = {}
    xf = getattr(sp, 'BONE_XF', {})
    for k, (par, a, b) in sp.BONES.items():
        a, b = apply_xf(np.array(a, float), xf.get(k)), apply_xf(np.array(b, float), xf.get(k))
        B[k] = (par, a, b)
        if k.endswith('L'):
            m = np.array([-1, 1, 1])
            rp = par[:-1] + 'R' if par and par.endswith('L') else par
            B[k[:-1] + 'R'] = (rp, a * m, b * m)
    order = []
    while len(order) < len(B):       # 親が必ず先に来る順
        for k, v in B.items():
            if k not in order and (v[0] is None or v[0] in order): order.append(k)
    return B, order


def seg_dist(P, a, b):
    d = b - a; t = np.clip((P - a) @ d / (d @ d + 1e-12), 0, 1)
    return np.linalg.norm(P - a - t[:, None] * d, axis=1)


def skin_weights(sp, part, P, B, order):
    """近い骨ほど強く引っぱられる。使ってよい骨は部品ごとに決めてある(腕が翼に付いていかない)"""
    W = np.zeros((len(P), len(order)))
    allow = [part['bone']] if part['bone'] else part['bones']
    for i, k in enumerate(order):
        base = k[:-1] if k[-1] in 'LR' and k[:-1] + 'L' in B else k
        if base not in allow: continue
        if part['only'] and base != k and k[-1] == 'R': continue       # 片側だけの物が中央を越えても、反対の手に付かない
        r = sp.BONE_R.get(base, .1)
        W[:, i] = np.exp(-seg_dist(P, B[k][1], B[k][2]) / (r * BONE_SOFT * 2)) if len(allow) > 1 or base != k else 1
    idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1)
    return idx, w / (w.sum(1, keepdims=True) + 1e-30)


# ---------------------------------------------------------------- 焼き付け
def rasterize(uv, tris, size):
    """テクスチャの各画素が、どの三角形のどこに当たるか"""
    tri = -np.ones((size, size), int); bar = np.zeros((size, size, 3))
    px = uv * size - .5
    for k, t in enumerate(tris):
        a, b, c = px[t]
        lo = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 1, size - 1)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-12: continue
        l0 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den
        l1 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den
        l2 = 1 - l0 - l1; m = (l0 > -.02) & (l1 > -.02) & (l2 > -.02)
        yy, xx = y[m], x[m]; tri[yy, xx] = k; bar[yy, xx] = np.c_[l0[m], l1[m], l2[m]]
    return tri, bar


def dilate(img, mask, n=10):
    """展開図のすき間へ色を伸ばす(遠くで縁に黒が出ないように)"""
    from scipy.ndimage import distance_transform_edt
    d, (iy, ix) = distance_transform_edt(~mask, return_indices=True)
    out = img[iy, ix]
    return out


def occlusion(P, N, V, T, rays=56, reach=.55, seed=1):
    from trimesh import Trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    R = RayMeshIntersector(Trimesh(V, T, process=False))
    rng = np.random.default_rng(seed); acc = np.zeros(len(P))
    for _ in range(rays):
        d = rng.normal(size=(len(P), 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
        d = d + N; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        loc, ray, _ = R.intersects_location(P + N * .006, d, multiple_hits=False)
        dist = np.full(len(P), 9.); dist[ray] = np.linalg.norm(loc - P[ray], axis=1)
        acc += np.clip(dist / reach, 0, 1) ** .6
    return acc / rays


def build(name, tex=1024, out=None, log=print):
    t0 = time.time()
    sp = importlib.import_module(name)
    log(f'[{name}] 形を彫る')
    parts = sculpt(sp, log)
    noise = Noise(11)

    # 1) 軽い網を1つにまとめて展開する。顔など細かく見せたい所は大きく割り当てる
    import xatlas
    LV, LT, PID, SUV = [], [], [], []
    off = 0
    for i, p in enumerate(parts):
        LV.append(p['lv']); LT.append(p['lt'] + off); PID.append(np.full(len(p['lv']), i)); off += len(p['lv'])
        SUV.append(p['suv'] if p['kind'] == 'sheet' else np.zeros((len(p['lv']), 2)))
    LV, LT, PID, SUV = np.vstack(LV), np.vstack(LT), np.concatenate(PID), np.vstack(SUV)
    # 人型の顔の正面は、まっすぐ写した四角として展開図に置く(目や口を動かすときに、絵の上の場所が分かるように)
    fi = next((i for i, p in enumerate(parts) if face3d.of(name, p['name'])), None); fc = fi is not None and face3d.of(name, parts[fi]['name'])
    if fc:
        one = bool(parts[fi]['only']); bx = face3d.box(fc, one); fx, fz = face3d.local(fc, LV); q = LV[LT]; nf = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); nf /= np.linalg.norm(nf, axis=1, keepdims=True) + 1e-12
        cx, cz = fx[LT], fz[LT]; pad = .002
        flat = (PID[LT[:, 0]] == fi) & (nf[:, 1] < -.04) & (cx.min(1) > bx[0] - pad) & (cx.max(1) < bx[1] + pad) & (cz.min(1) > bx[2] - pad) & (cz.max(1) < bx[3] + pad)
        FT, LT = LT[flat], LT[~flat]
    dens = np.array([getattr(sp, 'TEXEL', {}).get(p['name'], 1.0) for p in parts])
    co, po = xatlas.ChartOptions(), xatlas.PackOptions()
    co.max_iterations = 2
    po.padding = 5; po.resolution = tex

    def pack(d, brute):
        po.texels_per_unit, po.bruteForce = d, brute
        a = xatlas.Atlas(); a.add_mesh((LV * dens[PID][:, None]).astype(np.float32), LT.astype(np.uint32))
        if fc: a.add_mesh((np.array([[bx[i], 9, bx[j]] for i, j in ((0, 2), (1, 2), (1, 3), (0, 3))]) * dens[fi] * FACE_TEXEL).astype(np.float32), np.array([[0, 1, 2], [0, 2, 3]], np.uint32))
        a.generate(co, po)
        return a, a.atlas_count == 1 and a.width <= tex and a.height <= tex
    # 1枚に収まる最大の密度を探す(荒い詰め方で当たりを付け、最後だけ丁寧に詰める)
    lo, hi = tex * .1, tex * .8
    for _ in range(6):
        mid = (lo + hi) / 2
        if pack(mid, False)[1]: lo = mid
        else: hi = mid
    for d in lo * np.array([1.05, 1, .97, .94, .9, .85, .8, .7]):      # 入りきらないと2枚目へあふれて、絵が重なる
        at, ok = pack(d, True)
        if ok: lo = d; break
    vm, T, uv = at[0]; T = T.astype(int); uv = uv * [at.width / tex, at.height / tex]
    V, pid, suv = LV[vm], PID[vm], SUV[vm]; face = np.zeros(len(V)); finfo = {}
    if fc:
        v4, _, u4 = at[1]; cr = np.array([[bx[i], bx[j], 1] for i, j in ((0, 2), (1, 2), (1, 3), (0, 3))])[v4]
        A = np.linalg.lstsq(cr, u4 * [at.width / tex, at.height / tex], rcond=None)[0]      # 顔の座標 → 展開図
        k, inv = np.unique(FT, return_inverse=True); T = np.r_[T, inv.reshape(-1, 3) + len(V)]
        V, pid, suv = np.r_[V, LV[k]], np.r_[pid, PID[k]], np.r_[suv, SUV[k]]; uv = np.r_[uv, np.c_[fx[k], fz[k], np.ones(len(k))] @ A]; face = np.r_[face, np.ones(len(k))]
        M2 = np.linalg.inv(A[:2]); finfo = dict(face=face3d.info(fc, [*M2.T.ravel(), *(-A[2] @ M2)], one)); log(f'  顔 {len(FT)}面')
    log(f'  展開 {len(LT)}面 密度{lo:.0f}px/単位 使用率{at.utilization:.0%} ({time.time() - t0:.0f}s)')

    # 2) 軽い網の法線は、細かい網からもらう
    N = np.zeros_like(V)
    for i, p in enumerate(parts):
        m = pid == i
        if p['kind'] == 'sheet': N[m] = p['ln'][cKDTree(p['lv']).query(V[m])[1]]
        else:
            p['tree'] = cKDTree(p['hv'])
            d, k = p['tree'].query(V[m], k=12); n = p['hn'][k].mean(1)
            n[V[m][:, 0] == 0, 0] = 0
            N[m] = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

    bad = ~(np.linalg.norm(N, axis=1) > .5)
    N[bad] = [0, 0, 1]

    # 3) 画素ごとに細かい網の色と向きを拾い、うろこなどの細部を足す
    tri, bar = rasterize(uv, T, tex); mask = tri >= 0
    ti, bc = tri[mask], bar[mask]
    P = np.einsum('ij,ijk->ik', bc, V[T[ti]]); Nl = np.einsum('ij,ijk->ik', bc, N[T[ti]]); Nl /= np.linalg.norm(Nl, axis=1, keepdims=True) + 1e-9
    tp = pid[T[ti, 0]]; SU = np.einsum('ij,ijk->ik', bc, suv[T[ti]])
    ok = np.linalg.norm(Nl, axis=1) > .5; Nl[~ok] = [0, 0, 1]      # つぶれた三角形の画素
    M = len(P); col, Nh, rough, cav = np.zeros((M, 3)), Nl.copy(), np.full(M, .6), np.ones(M)
    surf = np.zeros((M, 3))
    for i, p in enumerate(parts):
        m = tp == i
        if not m.any(): continue
        if p['kind'] == 'sheet':
            c, h, r = sp.paint_sheet(p['name'], p['side'], P[m], SU[m], p['col'], noise)
            col[m], rough[m] = c, r
            surf[m] = surface.of_pixels(name, p['name'], np.broadcast_to(c, (m.sum(), 3)), rough[m])
            Nh[m] = perturb(P[m], Nl[m], lambda q, _u=SU[m], _p=p: h(q))
            continue
        d, k = p['tree'].query(P[m], k=4, workers=-1)
        w = 1 / (d + 1e-5); w /= w.sum(1, keepdims=True)
        Ph = np.einsum('ij,ijk->ik', w, p['hv'][k]); n = np.einsum('ij,ijk->ik', w, p['hn'][k]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
        c = p['repaint'](Ph, n) if p.get('repaint') else np.einsum('ij,ijk->ik', w, p['hc'][k])      # CRISP: 目や柄を画素ごとに描く
        det = sp.detail(p['name'], p['hv'], p['hn'], Scales, noise)
        Nh[m] = perturb(Ph, n, lambda q: det(q)[0])
        _, cv, tone, r = det(Ph)
        col[m] = c * (.62 + .38 * cv)[:, None] * (.90 + .20 * tone)[:, None]
        cav[m] = cv; rough[m] = r
        surf[m] = surface.of_pixels(name, p['name'], c, rough[m])
        if surface.scale_size(name, p['name']):       # うろこ。1枚ずつふくらませ、境目はつやを落とす
            sc = Scales(p['hv'], np.full(len(p['hv']), surface.scale_size(name, p['name'])))
            on = surface.is_scale(name, p['name'], c)
            Nh[m] = np.where(on[:, None], perturb(Ph, n, lambda q: det(q)[0] + sc(q)[0] * .45), Nh[m])
            _, e, tn = sc(Ph)
            col[m] *= np.where(on, (.86 + .14 * e) * (.95 + .10 * tn), 1)[:, None]
            surf[m] += np.c_[0 * e, np.where(on, .22 * (1 - e) + .14 * (tn - .5), 0), 0 * e]
        if fc and i == fi:
            on = face[T[ti[m], 0]] > 0; col[m] = np.where(on[:, None], face3d.shade(fc, Ph, n, col[m]), col[m])
            q = surf[m]; q[on & (q[:, 0] > .5)] = [.41, .60, 0]; q[on & face3d.wet(fc, Ph)] = [.45, .46, 0]; surf[m] = q      # 顔の正面に毛は生やさない。眼球はぬれたつや
    log(f'  細部 ({time.time() - t0:.0f}s)')

    # 4) くぼみの陰(AO)。鏡写しにした全身で計る。膜は薄いので陰を作る側から外す
    pose_v, pose_t, o = [], [], 0
    loose = lambda p: bool(re.fullmatch(getattr(sp, 'LOOSE', '-'), p['name']))      # 体と離れた物(床の光・丸まった姿)は陰を作らず、受けない
    for p in parts:
        if p['kind'] == 'sheet' or loose(p): continue
        for s in {True: (1,), 'R': (-1,)}.get(p['only'], (1, -1)):
            pose_v.append(apply_xf(p['hv'], p['xf']) * [s, 1, 1]); pose_t.append(p['ht'] + o); o += len(p['hv'])
    Pw = P.copy()
    for i, p in enumerate(parts):
        if p['xf'] is not None: Pw[tp == i] = apply_xf(P[tp == i], p['xf'])
    step = max(1, M // 160000); s = np.arange(0, M, step)
    ao_s = occlusion(Pw[s], Nl[s], np.vstack(pose_v), np.vstack(pose_t))
    d, k = cKDTree(np.c_[Pw[s], Nl[s] * .05]).query(np.c_[Pw, Nl * .05], k=6, workers=-1); w = 1 / (d + 1e-4)
    ao = (ao_s[k] * w).sum(1) / w.sum(1)
    ao = np.clip(.15 + 1.0 * ao, 0, 1)
    ao[np.isin(tp, [i for i, p in enumerate(parts) if loose(p)])] = 1
    lin = np.clip(col, 0, 1) ** 2.2
    shade = np.array(getattr(sp, 'SHADE', (.55, .22, .30)))       # 陰は黒でなく、体の色へ寄せて沈める
    lin *= shade + (1 - shade) * ao[:, None]
    col = lin ** (1 / 2.2)
    log(f'  陰 ({time.time() - t0:.0f}s)')

    # 5) 法線マップ。three.js が接線を画面の微分から作るのと同じ向きで焼く
    e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]
    d1, d2 = uv[T[:, 1]] - uv[T[:, 0]], uv[T[:, 2]] - uv[T[:, 0]]
    det_ = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det_[np.abs(det_) < 1e-14] = 1e-14
    TT = ((e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det_[:, None])[ti]; BB = ((e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det_[:, None])[ti]
    TT -= Nl * np.einsum('ij,ij->i', TT, Nl)[:, None]; BB -= Nl * np.einsum('ij,ij->i', BB, Nl)[:, None]
    TT /= np.linalg.norm(TT, axis=1, keepdims=True) + 1e-12; BB /= np.linalg.norm(BB, axis=1, keepdims=True) + 1e-12
    nx, ny, nz = (np.einsum('ij,ij->i', Nh, A) for A in (TT, BB, Nl))
    nm = np.c_[nx, -ny, np.maximum(nz, .15)]; nm /= np.linalg.norm(nm, axis=1, keepdims=True)

    def image(vals, fill):
        im = np.zeros((tex, tex, vals.shape[1])) + fill; im[mask] = vals
        return Image.fromarray((np.clip(dilate(im, mask), 0, 1) * 255 + .5).astype(np.uint8))
    I_col, I_nrm = image(col, 0), image(nm * .5 + .5, .5)
    I_orm = image(surf, 0).resize((tex // 2, tex // 2), Image.BOX)

    # 6) 左右を合わせ、骨の重みを付ける
    B, order = expand_bones(sp)
    Vw = V.copy(); J, W = np.zeros((len(V), 4), int), np.zeros((len(V), 4))
    for i, p in enumerate(parts):
        m = pid == i
        Vw[m] = apply_xf(V[m], p['xf']); J[m], W[m] = skin_weights(sp, p, Vw[m], B, order)
    fur = np.array([surface.fur_len(name, p['name']) for p in parts])[pid]          # 毛の長さ
    fur = fur * surface.near_face(name, V, [p['lv'] for p in parts if re.search('nose|eye|jaw|teeth|gums|tongue|beak', p['name'])])
    fur = fur * (1 - face)
    clear = np.zeros(len(V)); rules = getattr(sp, 'CLEAR', {})      # 透ける部品 {部品名の正規表現: 正面から見たときの濃さ}
    for i, p in enumerate(parts):
        clear[pid == i] = next((v for k, v in rules.items() if re.fullmatch(k, p['name'])), 0)
    swap = np.array([order.index(k[:-1] + ('R' if k[-1] == 'L' else 'L')) if k[-1] in 'LR' and k[:-1] + 'L' in B else i for i, k in enumerate(order)])
    n = len(V)
    V2 = np.vstack([Vw, Vw * [-1, 1, 1]]); N2 = np.vstack([N, N * [-1, 1, 1]]); U2 = np.vstack([uv, uv])
    J2, W2 = np.vstack([J, swap[J]]), np.vstack([W, W]); F2 = np.r_[fur, fur]; G2 = np.r_[face, face * .5]
    keep = lambda t, no: t[np.array([p['only'] != no for p in parts])[pid[t[:, 0]]]]
    both = lambda t: np.vstack([keep(t, 'R'), keep(t, True)[:, ::-1] + n])
    T2 = both(T)

    # 7) 遠く用の軽い網(頂点は共有し、並びだけを減らす)
    import meshoptimizer as mo
    dst = np.zeros(T.size, np.uint32)
    attr = np.c_[N, uv * 2].astype(np.float32)
    sz, fl = ctypes.c_size_t, ctypes.c_float     # この版の meshoptimizer は引数の型を宣言していないので、こちらで包んで渡す
    k = mo.simplify_with_attributes(
        dst, T.astype(np.uint32).ravel(), Vw.astype(np.float32), attr, np.array([.4, .4, .4, 1, 1], np.float32),
        index_count=sz(T.size), vertex_count=sz(n), vertex_positions_stride=sz(12), vertex_attributes_stride=sz(20), attribute_count=sz(5),
        target_index_count=sz(int(T.size * LOD1_RATIO) // 3 * 3), target_error=fl(.08), options=1)
    L1 = dst[:k].reshape(-1, 3).astype(int); L1 = both(L1)

    out = Path(out or ROOT / 'models' / f'{name}.glb'); out.parent.mkdir(exist_ok=True)
    zup = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]
    write_glb(out, zup(V2), zup(N2), U2, J2, W2, [T2, L1], order,
              {k: (B[k][0], zup(B[k][1][None])[0]) for k in order}, I_col, I_nrm, I_orm,
              dict(motion=sp.MOTION, surf=1, tpu=round(float(lo / tex), 4), height=float(V2[:, 2].max()), tips={k: zup(B[k][2][None])[0].round(4).tolist() for k in order},
                   **finfo, **getattr(sp, 'EXTRA', {})), F2 if fur.any() else None, G2 if fc else None, np.r_[clear, clear] if clear.any() else None)
    log(f'[{name}] 完成 {len(T2)}面/遠景{len(L1)}面 骨{len(order)} {out.stat().st_size / 1024:.0f}KB ({time.time() - t0:.0f}s)')
    return out


def perturb(P, N, height, eps=.0016):
    """高さの場の傾きぶん、面の向きを傾ける"""
    a = np.where(np.abs(N[:, 2:3]) < .9, [[0, 0, 1.]], [[1., 0, 0]])
    t = np.cross(a, N); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12; b = np.cross(N, t)
    gx = (height(P + t * eps) - height(P - t * eps)) / (2 * eps); gy = (height(P + b * eps) - height(P - b * eps)) / (2 * eps)
    lim = 1.6; g = np.hypot(gx, gy); f = np.minimum(1, lim / (g + 1e-9))
    n = N - t * (gx * f)[:, None] - b * (gy * f)[:, None]
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    return np.where(np.isfinite(n), n, N)


# ---------------------------------------------------------------- GLB
def write_glb(path, V, N, UV, J, W, lods, order, bones, I_col, I_nrm, I_orm, extras, fur=None, face=None, clear=None):
    buf, views, acc = bytearray(), [], []

    def view(data, target=None, stride=None):
        while len(buf) % 4: buf.append(0)
        v = dict(buffer=0, byteOffset=len(buf), byteLength=len(data))
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        buf.extend(data); views.append(v); return len(views) - 1

    def accessor(a, ctype, typ, target=34962, norm=False, stride=None, mm=False):
        d = dict(bufferView=view(a.tobytes(), target, stride), componentType=ctype, count=len(a) if typ != 'SCALAR' else len(V) if target == 34962 else a.size, type=typ)
        if norm: d['normalized'] = True
        if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc) - 1

    def pad4(a): return np.c_[a, np.zeros((len(a), 3), a.dtype)]
    pad = lambda a: np.c_[a, np.zeros((len(a), 1), a.dtype)]
    w = np.round(W * 255).astype(int); w[:, 0] += 255 - w.sum(1)      # 合計を必ず1に
    at = dict(POSITION=accessor(V.astype(np.float32), 5126, 'VEC3', mm=True),
              NORMAL=accessor(pad(np.round(N * 127).astype(np.int8)), 5120, 'VEC3', norm=True, stride=4),
              TEXCOORD_0=accessor(np.round(np.clip(UV, 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', norm=True),
              JOINTS_0=accessor(J.astype(np.uint8), 5121, 'VEC4'), WEIGHTS_0=accessor(w.astype(np.uint8), 5121, 'VEC4', norm=True))
    if fur is not None: at['_FUR'] = accessor(pad4(np.round(fur / FUR_MAX * 255).astype(np.uint8)), 5121, 'SCALAR', norm=True, stride=4)
    if face is not None: at['_FACE'] = accessor(pad4(np.round(face * 255).astype(np.uint8)), 5121, 'SCALAR', norm=True, stride=4)      # 1=左半分(と左右別の顔) / 0.5=鏡写しの右半分
    if clear is not None: at['_CLEAR'] = accessor(pad4(np.round(clear * 255).astype(np.uint8)), 5121, 'SCALAR', norm=True, stride=4)
    idx = [accessor(t.astype(np.uint16 if len(V) < 65536 else np.uint32).ravel(), 5123 if len(V) < 65536 else 5125, 'SCALAR', 34963) for t in lods]
    ibm = np.tile(np.eye(4), (len(order), 1, 1)); ibm[:, 3, :3] = [-bones[k][1] for k in order]
    ib = accessor(ibm.astype(np.float32).reshape(-1, 16), 5126, 'MAT4', None)
    imgs = []
    for im, q in ((I_col, 88), (I_nrm, 86), (I_orm, 78)):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); imgs.append(dict(bufferView=view(b.getvalue()), mimeType='image/webp'))
    nodes = []
    for k in order:
        par, p = bones[k]; q = p - (bones[par][1] if par else 0)
        nodes.append(dict(name=k, translation=[round(float(x), 5) for x in q]))
        ch = [i for i, c in enumerate(order) if bones[c][0] == k]
        if ch: nodes[-1]['children'] = ch
    nb = len(order); prim = lambda i: dict(attributes=at, indices=idx[i], material=0)
    nodes += [dict(name=f'lod{i}', mesh=i, skin=0) for i in range(len(lods))]
    nodes.append(dict(name='monster', children=[i for i, k in enumerate(order) if bones[k][0] is None] + [nb + i for i in range(len(lods))], extras=extras))
    g = dict(asset=dict(version='2.0', generator='aramon mon3d'), extensionsUsed=['EXT_texture_webp', 'KHR_mesh_quantization'],
             extensionsRequired=['EXT_texture_webp', 'KHR_mesh_quantization'],
             scene=0, scenes=[dict(nodes=[len(nodes) - 1])], nodes=nodes, meshes=[dict(name=f'lod{i}', primitives=[prim(i)]) for i in range(len(lods))],
             skins=[dict(joints=list(range(nb)), inverseBindMatrices=ib)],
             materials=[dict(name='body', pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicRoughnessTexture=dict(index=2), metallicFactor=0), normalTexture=dict(index=1))],
             textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=i))) for i in range(3)], images=imgs,
             samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], accessors=acc, bufferViews=views, buffers=[dict(byteLength=0)])
    while len(buf) % 4: buf.append(0)
    g['buffers'][0]['byteLength'] = len(buf)
    js = json.dumps(g, separators=(',', ':'), ensure_ascii=False).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + bytes(buf))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('names', nargs='*'); ap.add_argument('--all', action='store_true')
    ap.add_argument('--tex', type=int, default=1024); ap.add_argument('--out')
    a = ap.parse_args()
    names = sorted(p.stem for p in (HERE / 'species').glob('*.py') if not p.stem.startswith('_')) if a.all else a.names
    if not names: ap.error('モンスターの属性名か --all を指定してください')
    for nm in names: build(nm, a.tex, a.out)
