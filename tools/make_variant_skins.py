#!/usr/bin/env python3
"""ゲーム内の既存の絵(素の姿)から、SSRスキンの静止画と歩行16コマを作る。

外から絵をもらえない開催(自律運営)でも、新しい報酬スキンを用意できるようにするための道具。
  python3 tools/make_variant_skins.py            # 全部作る
  python3 tools/make_variant_skins.py --out DIR  # 確認用に別の場所へ
登録(SSR_SKINS / SSR_SKIN_AURA / SSR_SKIN_TIER3 / WALK_ANIM)は data.js へ手で書く。
"""
import argparse, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'monsters')


def load(name):
    a = np.asarray(Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')).astype(np.float32) / 255
    return a[..., :3], a[..., 3]


def ramp(t, stops):
    """明るさ t(0〜1) を色の並びへ写す"""
    xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][c] / 255 for s in stops]) for c in range(3)], -1)


def lum(rgb):
    return rgb @ np.array([.3, .59, .11], np.float32)


def norm(l, a):
    v = l[a > .5]
    lo, hi = np.percentile(v, 2), np.percentile(v, 98)
    return np.clip((l - lo) / max(hi - lo, .01), 0, 1)


def ice_dragon(rgb, a):
    """氷獄竜: 赤い鱗→白銀、腹と翼膜→オーロラ、上を向いた縁に霜が乗る"""
    scale = rgb.shape[0] / 320
    mx, mn = rgb.max(-1), rgb.min(-1)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    sat = (mx - mn) / np.maximum(mx, .01)
    warm = np.clip(((g - b) / np.maximum(mx - mn, .02) - .28) / .25, 0, 1)   # 黄・茶ほど1
    pale = np.clip((.35 - sat) / .15, 0, 1)                                   # 爪・牙
    red = (1 - warm) * (1 - pale)
    t = np.clip((mx * .75 + lum(rgb) * .45 - .12) / .8, 0, 1)
    # 体は白銀。青の色スキンと見分けがつくよう、青いのは影の側だけにする
    scales = ramp(t, [(0, (10, 16, 44)), (.28, (52, 78, 128)), (.52, (136, 172, 210)), (.78, (212, 232, 246)), (1, (255, 255, 255))])
    # 腹と翼膜はオーロラ(上=青緑 → 下=紫)。暗い面ほど深い藍
    yy = np.linspace(0, 1, a.shape[0])[:, None] * np.ones_like(a)
    aur = ramp(np.clip(yy * 1.5 - .1, 0, 1), [(0, (60, 240, 214)), (.45, (48, 132, 246)), (1, (150, 70, 236))])
    frost = aur * (.22 + .85 * t[..., None] ** 1.3) + .22 * np.clip(t - .7, 0, 1)[..., None]
    out = scales * red[..., None] + frost * (warm * (1 - pale))[..., None] + np.array([.62, .97, 1]) * (t * (1 - red - warm * (1 - pale)))[..., None]
    # 上を向いた面の霜(内側の高さの差から)
    sm = ndi.gaussian_filter(a, 2.2 * scale)
    top = np.clip(ndi.sobel(sm, 0) * .55 / 1, 0, 1)
    n = ndi.gaussian_filter(np.random.default_rng(7).random(a.shape), 1.6 * scale)
    n = (n - n.min()) / (n.max() - n.min())
    k = np.clip(top * (0.4 + 1.2 * n), 0, .6)[..., None]
    out = out * (1 - k) + np.array([.93, .98, 1]) * k
    return out, a


def kintsugi_golem(rgb, a):
    """金継ぎの巨神: 黒曜石の体に、岩の継ぎ目だけ金が流れる"""
    scale = rgb.shape[0] / 320
    l = lum(rgb)
    t = norm(l, a)
    body = ramp(t, [(0, (6, 6, 12)), (.45, (26, 26, 40)), (.8, (62, 64, 88)), (1, (150, 156, 190))])
    # 継ぎ目 = まわりより暗い細い谷
    fill = np.where(a > .5, l, np.nan)
    m = float(np.nanmean(fill))
    lf = np.where(a > .5, l, m)
    size = max(3, int(round(7 * scale)) | 1)
    valley = ndi.grey_closing(ndi.gaussian_filter(lf, .5 * scale), size=(size, size)) - lf
    inner = ndi.binary_erosion(a > .5, iterations=max(1, int(round(2 * scale))))
    g = np.clip((valley - .09) / .14, 0, 1) * inner
    lab, cnt = ndi.label(g > .25, structure=np.ones((3, 3)))
    if cnt:   # 小さな点は金にしない(線だけ残す)
        sz = ndi.sum(np.ones_like(g), lab, range(1, cnt + 1))
        keep = np.concatenate([[False], sz > 26 * scale * scale])
        g = g * ndi.binary_dilation(keep[lab], iterations=1)
    gold = ramp(np.clip(g * .75 + t * .35, 0, 1), [(0, (120, 66, 10)), (.5, (226, 158, 38)), (1, (255, 240, 170))])
    out = body * (1 - g[..., None]) + gold * g[..., None]
    glow = np.clip(ndi.gaussian_filter(g, 3.2 * scale) * .9, 0, .5)[..., None]
    out = out + glow * np.array([1, .62, .16]) * .75
    return out, a


JOBS = {
    # skinId: (加工, 素体, 正面の静止画, 後ろの静止画)
    'glacies_ssr': (ice_dragon, 'fire', 'fire', 'fire_walk_b1'),
    'kintsugi_ssr': (kintsugi_golem, 'rock', 'rock', 'rock_walk_b1'),
}


def save(rgb, a, path, size, fit=False):
    im = Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1) * 255).astype(np.uint8), 'RGBA')
    if fit:   # 静止画の決まり: 正方形・被写体が高さの9割・足元が下端付近
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
        k = min(size * .9 / im.height, size * .98 / im.width)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        c = Image.new('RGBA', (size, size))
        c.paste(im, ((size - im.width) // 2, round(size * .97) - im.height))
        im = c
    im.quantize(colors=256, method=Image.FASTOCTREE).save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=SRC)
    o = ap.parse_args().out
    for sid, (fn, base, front, back) in JOBS.items():
        key = sid[:-4]
        save(*fn(*load(front)), f'{o}/{sid}.png', 512, True)
        save(*fn(*load(back)), f'{o}/{key}_player_ssr.png', 512, True)
        for d in 'fb':
            for i in range(1, 9):
                save(*fn(*load(f'{base}_walk_{d}{i}')), f'{o}/{sid}_walk_{d}{i}.png', 320)
        print('ok', sid)


if __name__ == '__main__':
    main()
