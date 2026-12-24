"""顔の表(face3d.py の FACE)の lid を測るための図。目のまわりだけを、まぶたの物差しを重ねて大きく描く。

  python3 tools/mon3d/eyemap.py <モンスター> [出力.png]

たての線=目の中の横の位置(-1 目がしら 〜 1 目じり)、よこの線=両目じりを結ぶ線からの高さ(千分の1)。
-1 から .25 おきの9本の線で、上のまぶたの縁(まつ毛の下側)と下のまぶたの縁の高さを読み、lid=([上9つ], [下9つ]) へ書く。
"""
import importlib
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE / 'species'), str(HERE / 'species/v1')]
import numpy as np
from PIL import Image, ImageDraw
from trimesh import Trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector

import build
import face3d

SIZE, SPAN = 620, 1.35      # 図の大きさ / 目の半幅の何倍まで描くか


def main(name, out):
    f = face3d.FACE[name]; sp = importlib.import_module(name); names = list(sp.PALETTE)
    p = next(q for q in sp.parts() if q.name == f['part']); v, t = p.mesh(half=not p.only)
    x0, z0, x1, z1 = f['eye'][:4]; m, w = (x0 + x1) / 2, (x1 - x0) / 2
    up, dn = face3d.lids(f); high = max(np.max(np.abs(up)), np.max(np.abs(dn))) + f['lash'] + w * .35
    X, V = np.meshgrid(np.linspace(-SPAN, SPAN, SIZE), np.linspace(high, -high, SIZE))
    x, z = m + X * w, V + (z0 + z1) / 2 + (z1 - z0) / 2 * X
    a = np.radians(f.get('ang', 0)); cx, cz = f.get('c', (0, 0))
    at = np.c_[(x * np.cos(a) - z * np.sin(a) + cx).ravel(), np.full(x.size, -3.), (x * np.sin(a) + z * np.cos(a) + cz).ravel()]
    loc, ray, tri = RayMeshIntersector(Trimesh(v, t, process=False)).intersects_location(at, np.tile([0, 1., 0], (len(at), 1)), multiple_hits=False)
    n = build.normals(v, t)[t[tri]].mean(1); base = p.material_weights(loc, names) @ (np.array([sp.PALETTE[k] for k in names]) / 255)
    im = np.full((x.size, 3), .4); im[ray] = np.clip(sp.paint(p.name, loc, n, base, build.Noise()), 0, 1)
    img = Image.fromarray((im.reshape(SIZE, SIZE, 3) * 255).astype(np.uint8)); d = ImageDraw.Draw(img)
    for k in np.arange(-1.25, 1.3, .25):
        q = (k + SPAN) / (2 * SPAN) * SIZE; d.line([(q, 0), (q, SIZE)], fill=(0, 170, 0)); d.text((q + 1, 2), f'{k:.2f}', fill=(255, 0, 0))
    for k in np.arange(-.1, .11, .01):
        q = (high - k) / (2 * high) * SIZE
        if 0 < q < SIZE: d.line([(0, q), (SIZE, q)], fill=(0, 170, 0)); d.text((2, q), f'{k * 1000:.0f}', fill=(255, 0, 0))
    img.save(out); print(out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else f'/tmp/eye_{sys.argv[1]}.png')
