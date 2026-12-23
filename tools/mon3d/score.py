#!/usr/bin/env python3
"""3Dモデルが元の2D絵をどれだけ再現しているかを数字にする(開発用)。

    python3 tools/mon3d/score.py fire fox            点数を出す
    python3 tools/mon3d/score.py --all --json out.json
    python3 tools/mon3d/score.py fire --keep DIR     描き出した画像を残す

点(100点満点) = 正面 .55 + 背面 .30 + 歩き .15。正面と背面は 形 .4 / 配色 .3 / 模様と細部 .3。
  形       輪郭どうしの重なり(IoU)。大きさと位置はいちばん合う所へそろえ、向きは±24度の中で一番合うものを使う
  配色     重なった所の色の差(Lab)と、全体の色の割合の近さ
  模様と細部  明暗の線の向き(HOG)と並び(SSIM)の近さ。目・模様・装飾の位置と形が合うほど高い
  歩き     歩行の絵の各コマに、いちばん近い歩きの姿勢の輪郭の重なり
絵と立体は描き方も姿勢も違うので100点にはならない。「目安」= 元絵と歩行の絵(同じモンスターを描いた別の2D絵)を
同じ物差しで比べた点。これに並べば、2D絵どうしの違いと同じくらい似ている。
"""
import argparse, json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from skimage.color import rgb2lab
from skimage.feature import hog
from skimage.metrics import structural_similarity

ROOT = Path(__file__).resolve().parent.parent.parent
MON = ROOT / 'monsters'
N = 160            # 比べるときの1辺


def pics(i):
    """id → (正面, 背面, 歩行の頭文字)"""
    if '_ssr' in i:
        a, b = i.split('_ssr')
        return MON / f'{i}.png', MON / f'{a}_player_ssr{b}.png', i
    return MON / f'{i}.png', MON / f'{i}_player.png', i


def clean(im):
    """いちばん大きい塊と、その1%以上の塊だけを残す(絵の端の点線などのごみを除く)"""
    a = np.asarray(im.convert('RGBA')).copy()
    lab, n = nd.label(a[..., 3] > 100)
    if n > 1:
        s = nd.sum(np.ones(lab.shape), lab, range(1, n + 1))
        a[~np.isin(lab, 1 + np.nonzero(s >= s.max() * .01)[0])] = 0
    return Image.fromarray(a)


def fit(im, scale=1., dx=0., dy=0.):
    """体の箱を N×N へ。基準は面積の平方根(羽や武器の先に引っぱられない)と重心"""
    a = np.asarray(im)[..., 3] > 100
    y, x = np.nonzero(a); k = N * .42 / np.sqrt(len(x)) * scale
    cx, cy = x.mean() + dx / k, y.mean() + dy / k; h = N / 2 / k
    p = Image.fromarray(np.dstack([np.asarray(im)[..., :3] * a[..., None], a * 255]).astype(np.uint8))
    o = np.asarray(p.transform((N * 2, N * 2), Image.AFFINE, (1 / k / 2, 0, cx - h, 0, 1 / k / 2, cy - h), Image.BICUBIC)).astype(np.float32)
    o = o.reshape(N, 2, N, 2, 4).mean((1, 3)); m = o[..., 3:] / 255
    return np.where(m > .02, o[..., :3] / np.maximum(m, .02), 0).clip(0, 255) / 255, m[..., 0]


def iou(a, b):
    return float(np.minimum(a, b).sum() / np.maximum(a, b).sum())


def align(im, ref):
    """ref(輪郭)にいちばん重なる大きさと位置を探す"""
    best = (iou(fit(im)[1], ref), 1., 0., 0.)
    for st in (.10, .05, .025):
        go = True
        while go:
            go = False; _, s, x, y = best
            for d in ((s * (1 + st), x, y), (s / (1 + st), x, y), (s, x + st * 80, y), (s, x - st * 80, y), (s, x, y + st * 80), (s, x, y - st * 80)):
                if not .6 < d[0] < 1.6: continue
                v = iou(fit(im, *d)[1], ref)
                if v > best[0] + 1e-4: best = (v, *d); go = True
    return best


def flat(rgb, m):
    return rgb * m[..., None] + .5 * (1 - m[..., None])


def colour(a, ma, b, mb):
    w = np.minimum(ma, mb); s = 5
    la, lb = (nd.gaussian_filter(rgb2lab(r) * m[..., None], (s, s, 0)) / np.maximum(nd.gaussian_filter(m, s), .05)[..., None] for r, m in ((a, ma), (b, mb)))
    d = la - lb; d[..., 0] *= .6                       # 明るさの差は光の当たり方でも変わるので軽く見る
    near = float((np.exp(-np.sqrt((d ** 2).sum(-1)) / 28) * w).sum() / w.sum())

    def hist(r, m):
        l = rgb2lab(r)[m > .5]
        h, _ = np.histogramdd(l, bins=(6, 9, 9), range=((0, 100), (-80, 80), (-80, 80)))
        h = nd.gaussian_filter(h, .8); return h / h.sum()
    return .6 * near + .4 * float(np.sqrt(hist(a, ma) * hist(b, mb)).sum())


def detail(a, ma, b, mb):
    ga, gb = (flat(r, m) @ np.array([.3, .59, .11]) for r, m in ((a, ma), (b, mb)))
    w = np.minimum(ma, mb) > .5
    ha, hb = (hog(nd.gaussian_filter(g, 1), orientations=9, pixels_per_cell=(10, 10), cells_per_block=(2, 2), feature_vector=False) for g in (ga, gb))
    n = ha.shape[0]; cw = np.array([[w[y * 10:y * 10 + 20, x * 10:x * 10 + 20].mean() for x in range(n)] for y in range(n)])
    cos = (ha * hb).sum((2, 3, 4)) / np.maximum(np.sqrt((ha ** 2).sum((2, 3, 4)) * (hb ** 2).sum((2, 3, 4))), 1e-6)
    ss = structural_similarity(nd.gaussian_filter(ga, 1.5), nd.gaussian_filter(gb, 1.5), data_range=1, win_size=15, full=True)[1]
    return .6 * float((cos * cw).sum() / cw.sum()) + .4 * float(np.clip(ss, 0, 1)[w].mean())


def view(ref, cands):
    """元絵 ref と、向きを変えた候補のうち一番合うもの"""
    a, ma = fit(ref); out = None
    top = sorted(((align(c, ma), i) for i, c in enumerate(cands)), key=lambda t: -t[0][0])[:3]
    for al, i in top:
        b, mb = fit(cands[i], *al[1:]); f, c, d = al[0], colour(a, ma, b, mb), detail(a, ma, b, mb)
        t = .4 * f + .3 * c + .3 * d
        if out is None or t > out['点']: out = {'点': t, '形': f, '配色': c, '細部': d, '向き': i}
    return out


def strip(p, w, rows=1):
    im = Image.open(p).convert('RGBA'); return [im.crop((x, y * w, x + w, y * w + w)) for y in range(rows) for x in range(0, im.width, w)]


def sheet(i, d, to, res):
    """元絵と3Dを並べた画像。上=正面と背面(元絵 / 3D / 重ね。赤=元絵だけにある 青=3Dだけにある) 下=歩行の絵と3Dの歩き"""
    f, b, w = pics(i); S = 320; W = Image.new('RGB', (S * 6, S + 4 * 160), (96, 100, 108)); st = strip(d / f'{i}_still.png', 640)
    for j, (p, c, r) in enumerate(((f, st[:5], res[0]), (b, st[5:], res[1]))):
        x, (a, ma), im = j * 3 * S, fit(clean(Image.open(p))), c[r['向き']]
        q, mq = fit(im, *align(im, ma)[1:])
        ov = np.dstack([ma, np.minimum(ma, mq), mq]) * .8 + .1
        for k, v in enumerate((flat(a, ma), flat(q, mq), ov)): W.paste(Image.fromarray((v * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS), (x + k * S, 0))
    wk = strip(d / f'{i}_walk.png', 240, 2)
    for j, s in enumerate('fb'):
        for k in range(8):
            p = MON / f'{w}_walk_{s}{k + 1}.png'
            if p.exists(): m = Image.open(p).convert('RGBA').resize((160, 160)); W.paste(m, (k * 160, S + j * 320), m)
            m = wk[j * 8 + k].resize((230, 230)); W.paste(m, (k * 160 - 35, S + j * 320 + 125), m)
    W.save(to)


def score(i, d, to=None):
    f, b, w = pics(i); f, b = clean(Image.open(f)), clean(Image.open(b))
    st = strip(d / f'{i}_still.png', 640); wk = strip(d / f'{i}_walk.png', 240, 2)
    A, B = view(f, st[:5]), view(b, st[5:])
    if to: sheet(i, d, to, (A, B))
    ws, ref = [], []
    for s, mine, orig in (('f', wk[:8], f), ('b', wk[8:], b)):
        q = [clean(Image.open(p)) for p in (MON / f'{w}_walk_{s}{k}.png' for k in range(1, 9)) if p.exists()]
        if not q: continue
        ws += [max(align(c, fit(x)[1])[0] for c in mine[::2]) for x in q[::2]]
        ref.append(view(orig, q[::2]))
    W = float(np.mean(ws)) if ws else None
    tot = .55 * A['点'] + .30 * B['点'] + .15 * W if ws else (.55 * A['点'] + .30 * B['点']) / .85
    r = lambda v: round(100 * v, 1)
    o = {'id': i, '総合': r(tot), '正面': r(A['点']), '背面': r(B['点']), '歩き': r(W) if ws else None,
         '形': r(.65 * A['形'] + .35 * B['形']), '配色': r(.65 * A['配色'] + .35 * B['配色']), '細部': r(.65 * A['細部'] + .35 * B['細部'])}
    if len(ref) == 2: o['目安'] = r(.65 * ref[0]['点'] + .35 * ref[1]['点'])
    return o


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('ids', nargs='*'); ap.add_argument('--all', action='store_true'); ap.add_argument('--json'); ap.add_argument('--keep'); ap.add_argument('--sheet', help='1体だけのとき、元絵と並べた画像を書き出す')
    a = ap.parse_args(); ids = a.ids or (sorted(p.stem for p in (ROOT / 'models').glob('*.glb')) if a.all else [])
    if not ids: ap.error('モンスターのidを書くか --all を付ける')
    with tempfile.TemporaryDirectory() as t:
        d = Path(a.keep or t).resolve()
        subprocess.run(['node', str(ROOT / 'tools/mon3d/score.mjs'), str(d), ','.join(ids)], check=True)
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor() as ex: R = list(ex.map(score, ids, [d] * len(ids), [a.sheet] * len(ids)))
    for r in sorted(R, key=lambda r: r['総合']): print(' '.join(f'{k}={v}' for k, v in r.items()))
    if a.json: Path(a.json).write_text(json.dumps(R, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    sys.exit(main())
