"""3Dモデルから、ゲームに要る2Dの絵(アイコン・立ち絵・歩き)をまとめて焼く。

  python3 tools/mon3d/stills.py hum_ssr          monsters/ へ書き出す(18枚)
  python3 tools/mon3d/stills.py jelly --out /tmp/x

SSRスキン(名前が _ssr で終わる)は <id>.png / <元>_player_ssr.png / <id>_walk_f1..8 _b1..8、
新しいモンスターは <id>.png / <id>_player.png / <id>_walk_…。大きさと余白は今ある絵にそろえてある。
後ろ姿の名前を変えたいときは --player で指定する(元のモンスターに別のSSRがすでにある場合)。"""
import argparse, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]


def shoot(name, out, *args):
    subprocess.run(['node', str(ROOT / 'tools/mon3d/check.mjs'), name, '--bare', '--shot', str(out), *map(str, args)], check=True, stdout=subprocess.DEVNULL)
    return Image.open(out).convert('RGBA')


def box(ims):
    """まとめて切り抜く範囲(うすい光は体の大きさに数えない)"""
    a = np.max([np.asarray(i)[..., 3] for i in ims], 0) > 110; y, x = np.where(a); return x.min(), y.min(), x.max() + 1, y.max() + 1


def fit(im, b, size, top, bottom, side):
    """範囲 b を、枠 size の中の 上 top〜下 bottom へ収める"""
    k = min((bottom - top) / (b[3] - b[1]), (size - side * 2) / (b[2] - b[0])); cx = (b[0] + b[2]) / 2
    # 出力の点 → 元の絵の点。大きいまま少し縮めてから写す(細い線がちらつかない)
    s = im.resize((round(im.width * k * 2), round(im.height * k * 2)), Image.LANCZOS); o = Image.new('RGBA', (size * 2, size * 2))
    o.paste(s, (round(size - cx * k * 2), round(bottom * 2 - b[3] * k * 2))); return o.resize((size, size), Image.LANCZOS)


def save(im, path):
    a = np.asarray(im).copy(); a[a[..., 3] < 6] = 0
    Image.fromarray(a).quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('--out', default=str(ROOT / 'monsters')); ap.add_argument('--player'); ap.add_argument('--yaw', type=float, default=-16)
    a = ap.parse_args(); n, out = a.name, Path(a.out); out.mkdir(exist_ok=True)
    pl = a.player or (n[:-4] + '_player_ssr' if n.endswith('_ssr') else n + '_player')
    with tempfile.TemporaryDirectory() as t:
        s = shoot(n, Path(t) / 'a.png', '--close', '--deg', f'{a.yaw},180', '--w', 1100, '--y', 1.05, '--d', 8.4, '--el', .10)
        for i, f in enumerate((n, pl)): c = s.crop((1100 * i, 0, 1100 * i + 1100, 1100)); save(fit(c, box([c]), 512, 36, 497, 6), out / f'{f}.png')
        s = shoot(n, Path(t) / 'b.png', '--cycle', 1, '--deg', '0,180', '--w', 480, '--y', 1.05, '--d', 8.8, '--el', .16)
        for j, d in enumerate('fb'):
            fs = [s.crop((480 * i, 480 * j, 480 * i + 480, 480 * j + 480)) for i in range(8)]; b = box(fs)      # 8コマで同じ大きさ・同じ足元にする
            for i, c in enumerate(fs): save(fit(c, b, 320, 36, 303, 6), out / f'{n}_walk_{d}{i + 1}.png')
    print(f'{n}: {n}.png {pl}.png {n}_walk_f1..8 b1..8 → {out}')


if __name__ == '__main__': main()
