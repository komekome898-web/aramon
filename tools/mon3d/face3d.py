"""人型の顔。目・鼻・口の場所の表 FACE と、そこを立体に彫る関数。build.py が読む。

ここで決めた場所は、顔の正面をまっすぐ写した展開図(planar)といっしょに .glb へ書き込まれ、
mon3d_face.js がまばたき・視線・まゆ・口を動かすのに使う。1体足すときは FACE へ1行足して焼き直す。

  part   顔が描いてある部品の名前
  c, ang 顔の中心と傾き(度)。首をかしげて彫ってある体だけ。以下の場所はすべてこの中心から測る
  eye    (内の目じり x, z, 外の目じり x, z, 上の深さ, 下の深さ)  深さ=2つの目じりを結ぶ線からまぶたの縁まで
  lid    まぶたの縁が弧でない目。目がしら→目じりの9か所で測った上と下の縁(千分の1。eye の深さの代わり)。測り方は README
  lash   上のまつ毛の太さ       brow  まゆの高さ z(無ければ None)
  nose   鼻先の高さ z と、鼻の高さの倍率
  mouth  (高さ z, 半分の幅, 反り)  反り>0 は両端が上がる。無ければ None(仮面・くちばし・覆面)
  open   もとの絵で口が開いている(唇の血色を足さない)
  eyes   1=左目だけ動かす(右目が閉じている顔)
  skin   まぶたの色を借りる場所(目の下の縁からの深さ)
  glow   光る目。眼球のつやを付けない
"""
import numpy as np

from sculpt import smoothstep as ss

FACE = {
    'pixie': dict(part='head', eye=(.045, 1.649, .116, 1.654), lid=([8, 20, 20, 20, 19, 19, 18.5, 17, 4], [-4, -22, -27, -30, -31.5, -31, -28.5, -22, -8]), lash=0.011, brow=1.686, nose=(1.611, .7), mouth=(1.584, .013, 8)),
    'fox': dict(part='head', eye=(.036, 1.640, .120, 1.634), lid=([-3, 10, 12, 12, 12, 12.5, 12.5, 7, -2], [-4, -14, -20, -23, -25, -24.5, -22, -13, -3]), lash=0.013, brow=1.671, nose=(1.588, .9), mouth=(1.551, .011, -14)),
    'aqua': dict(part='head', eye=(.0455, 1.600, .096, 1.600), lid=([23, 25, 26, 26, 26, 25, 23, 18, 9], [-12, -23, -30, -32, -32.5, -32, -30, -23, -10]), lash=0.008, brow=1.675, nose=(1.567, .7), mouth=(1.545, .015, 6)),
    'ogre': dict(part='head', eye=(.028, 1.624, .120, 1.646), lid=([-1, 8, 11.5, 13, 14, 13.5, 10.5, 4, -3], [-2, -8, -14, -18.5, -21, -22, -22, -16, -3.5]), lash=0.012, brow=1.678, nose=(1.587, 1.1), mouth=(1.549, .026, -10)),
    'choco_ssr': dict(part='head', eye=(.020, 1.7475, .082, 1.7475, .015, .0165), lash=.010, brow=1.785, nose=(1.708, 1.), mouth=(1.670, .019, 9)),
    'satsuki_ssr': dict(part='face', eye=(.0185, 1.784, .0785, 1.784, .0125, .010), lash=.007, brow=1.819, nose=(1.741, 1.), mouth=(1.717, .023, 11)),
    'satsuki_ssr_awake': dict(part='face', c=(.0037, 1.792), ang=-7.1, eye=(.019, -.001, .074, -.001, .009, .010), lash=.007, brow=.022, nose=(-.046, 1.), mouth=(-.067, .024, 11)),
    'tsukasa_ssr': dict(part='head', eye=(.0157, 1.806, .0815, 1.800, .011, .0155), lash=.006, brow=1.843, nose=(1.767, 1.), mouth=(1.7475, .020, 9)),
    'aqua_ssr': dict(part='head', c=(-.1019, 1.787), ang=14.2, eye=(.017, -.002, .080, -.001, .011, .0125), lash=.007, brow=.028, nose=(-.042, 1.), mouth=(-.074, .030, 12), open=1),
    'tamamo_ssr': dict(part='head', eye=(.0275, 1.505, .133, 1.510), lid=([-1, 6, 9, 9.5, 10, 9.5, 8, 4, 0], [-12, -24, -34, -39.5, -38.5, -34, -29, -22, -8]), lash=0.016, brow=1.549, nose=(1.464, .8), mouth=(1.4145, .011, -8)),
    'zan_ssr': dict(part='face', eye=(.041, 1.664, .124, 1.743), lid=([0, 2, 3, 3.5, 4, 4, 4, 3.5, 2], [-3, -17, -29, -39, -47, -52.5, -56, -55, -43]), lash=0.005, brow=None, nose=(1.62, 0), mouth=None),
    'guts_ssr': dict(part='head', eye=(.014, 1.696, .0534, 1.708), lid=([0, 3.5, 5, 5, 5, 4.5, 3.5, 1.5, -1.5], [-0.5, -2, -4.5, -5.2, -5.4, -5.4, -5, -4, -2.5]), lash=0.0035, brow=1.719, nose=(1.655, 1.2), mouth=(1.629, .028, -9), eyes=1, skin=.009),
    'rock_ssr': dict(part='head', eye=(.021, 1.879, .059, 1.884, .006, .006), lash=.003, brow=1.897, nose=(1.843, 0), mouth=None),
    'oki_ssr': dict(part='head', eye=(.032, 1.745, .094, 1.786), lid=([3, 1, 0, -0.5, -1, -2, -3, -4.5, -5], [2, -11, -20, -26.5, -29.5, -28.5, -25, -18, -6]), lash=0.01, brow=1.795, nose=(1.70, 0), mouth=None),
    'centaur': dict(part='head', eye=(.0464, 1.696, .109, 1.750), lid=([-5, -2, 1, 2, 3, 3, 2, -2, -6], [-6, -16, -25, -32, -34, -31, -26, -17, -7]), lash=0.01, brow=None, nose=(1.62, 0), mouth=None),
    'illumine': dict(part='head', eye=(.042, 1.493, .1195, 1.533), lid=([3, 24, 31.5, 32, 29.5, 23.5, 15.5, 5, -11], [-1, -25, -35, -40.5, -42, -40, -37, -30, -13]), lash=0.007, brow=None, nose=(1.45, 0), mouth=None, glow=1),
    'persephone_ssr': dict(part='face', eye=(.030, 1.470, .128, 1.516), lid=([0, 22, 32, 33, 32, 29, 24, 17, 5], [-12.5, -30.5, -35.5, -40.5, -42.5, -43.0, -41.5, -27.5, -7.5]), lash=0.01, brow=None, nose=(1.43, .5), mouth=None, glow=1),
    'joker': dict(part='mask', eye=(.047, 1.690, .066, 1.690), lid=([-22, -16, 2, 8, 9, 9, 7, -8, -12], [-15.5, -17, -20.5, -21, -20, -15, -6, -2, -5.5]), lash=0.007, brow=1.735, nose=(1.66, 0), mouth=None, glow=1),
    'joker_ssr': dict(part='mask', c=(.036, 0), eye=(.009, 1.514, .052, 1.533, .006, .013), lash=.004, brow=None, nose=(1.49, .8), mouth=None, glow=1),
}


def of(name, part):
    f = FACE.get(name)
    return f if f and f['part'] == part else None


def local(f, P):
    """部品の座標 → 顔の座標(左右 x, 高さ z)"""
    a = np.radians(f.get('ang', 0)); cx, cz = f.get('c', (0, 0)); x, z = P[:, 0] - cx, P[:, 2] - cz
    return x * np.cos(a) + z * np.sin(a), -x * np.sin(a) + z * np.cos(a)


def eye(f, x, z):
    """目の中での位置。(横 -1〜1, 目じりの線からの高さ, 上の縁, 下の縁)"""
    x0, z0, x1, z1 = f['eye'][:4]; m, w = (x0 + x1) / 2, (x1 - x0) / 2
    X = (np.abs(x) - m) / w; v = z - (z0 + z1) / 2 - (z1 - z0) / 2 * X
    up, dn = lids(f); return X, v, curve(up, X), curve(dn, X)


def lids(f):
    """上と下のまぶたの縁を、目がしら→目じりの9か所の高さで"""
    if 'lid' in f: return np.array(f['lid']) / 1000
    U = np.abs(np.linspace(-1, 1, 9)); return f['eye'][4] * (1 - U ** 2.6), -f['eye'][5] * (1 - U ** 2.4)


def curve(k, X):
    """9か所をなめらかにつなぐ(mon3d_face.js の lidAt と同じ式)"""
    u = np.clip(X * 4 + 4, 0, 8); i = np.minimum(u.astype(int), 7); f = u - i; at = lambda j: k[np.clip(j, 0, 8)]
    a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
    return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


def depth(f):
    up, dn = lids(f); return up.max(), -dn.min()


def moving(f, x):
    return x > 0 if f.get('eyes') else np.ones(len(x), bool)


def relief(f, P, N):
    """目のくぼみ・眼球・まぶた・まゆの出っぱり・鼻・唇の高さ"""
    x, z = local(f, P); ax = np.abs(x); front = ss(.25, .6, -N[:, 1])
    X, v, up, dn = eye(f, x, z); x0, z0, x1, z1 = f['eye'][:4]; t, b = depth(f); w = (x1 - x0) / 2; s = w / .035; h = np.zeros(len(P))
    # 目のくぼみ。目がしら側が深い
    r = np.hypot(X * .82, v / (t + b + .020 * s))
    h -= .0052 * s * ss(1.45, .55, r) * (1 + .35 * ss(.3, -1., X))
    # 眼球。縁で一段落ち、真ん中がまるく出る
    inside = ss(-.0012, .0012, up - v) * ss(-.0012, .0012, v - dn) * ss(1.02, .97, np.abs(X))
    mid = (up + dn) / 2; q = np.clip(X * X * .85 + ((v - mid) / (.62 * (t + b) + 1e-6)) ** 2, 0, 1)
    h += inside * (-.0045 * s + .0110 * s * np.sqrt(1 - q)) * moving(f, x)
    # 上まぶたの厚みと、下まぶたのふち
    la = f['lash']; e = ss(1.18, .95, np.abs(X))
    h += e * .0042 * s * ss(-.0006, .0012, v - up) * ss(la + .010 * s, la * .6, v - up)
    h += e * .0010 * s * ss(.0006, -.0010, v - dn) * ss(-.009 * s, -.002, v - dn)
    k, nz = f['nose'][1], f['nose'][0]
    if f['brow']:
        h += .0040 * s * np.exp(-((v - (f['brow'] - (z0 + z1) / 2)) / (.011 * s)) ** 2) * ss(1.35, .8, np.abs(X))
    if k:      # 鼻すじ・鼻先・小鼻
        top = (z0 + z1) / 2 + .004; u = np.clip((z - nz) / (top - nz), 0, 1); wd = (.0062 + .0045 * (1 - u)) * s
        h += k * s * (.0112 - .0080 * u) * np.exp(-(ax / wd) ** 2) * ss(nz - .009 * s, nz + .001 * s, z) * ss(top + .018 * s, top - .006 * s, z)
        h += k * s * .0036 * np.exp(-((ax - .0088 * s) / (.0045 * s)) ** 2 - ((z - nz + .001 * s) / (.0055 * s)) ** 2)
    if f['mouth']:      # 上唇・合わせ目・下唇・その下のくぼみ
        mz, mw, cv = f['mouth']; d = z - mz - cv * x * x; g = ss(1.6, .3, ax / mw) * (.7 if mw < .016 else 1)
        h += s * g * (.0022 * np.exp(-((d - .0042 * s) / (.0036 * s)) ** 2) + .0028 * np.exp(-((d + .0056 * s) / (.0044 * s)) ** 2)
                      - .0020 * np.exp(-(d / (.0016 * s)) ** 2) - .0014 * np.exp(-((d + .0150 * s) / (.0050 * s)) ** 2))
        h += .0022 * s * np.exp(-((ax - 1.9 * w) / (1.1 * w)) ** 2 - ((z - (nz + mz) / 2) / (.020 * s)) ** 2)      # ほお
    return h * front


def shade(f, P, N, C):
    """彫った所の陰。まぶたの下・目がしら・小鼻の下・唇の下を、肌の色のまま一段暗く"""
    if f.get('glow'): return C
    x, z = local(f, P); ax = np.abs(x); X, v, up, dn = eye(f, x, z); x0, z0, x1, z1 = f['eye'][:4]; t, b = depth(f); w = (x1 - x0) / 2; s = w / .035
    front = ss(.25, .6, -N[:, 1]); e = ss(1.02, .97, np.abs(X)); inside = ss(-.001, .001, up - v) * ss(-.001, .001, v - dn) * e
    on = moving(f, x); C = C * (1 - (.34 * inside * on * ss(.0105 * s, .0005, up - v) * front)[:, None] * [1., .95, .78])      # まぶたが眼球へ落とす影
    skin = (1 - inside) * front; la = f['lash']; d = np.zeros(len(P))
    d += .13 * np.exp(-((X + 1.10) / .32) ** 2 - ((v - .004 * s) / (.013 * s)) ** 2)                                      # 目がしらのくぼみ
    d += .12 * ss(1.15, .8, np.abs(X)) * ss(la - .001, la + .003 * s, v - up) * ss(la + .013 * s, la + .004 * s, v - up)     # 二重のみぞ
    d += .04 * ss(1.1, .7, np.abs(X)) * ss(-.0005, -.003 * s, v - dn) * ss(-.013 * s, -.004 * s, v - dn)                    # 涙袋の下
    nz, k = f['nose']
    if k:
        d += k * .26 * np.exp(-(ax / (.0095 * s)) ** 2 - ((z - nz + .0085 * s) / (.0040 * s)) ** 2)
        d += k * .10 * np.exp(-((ax - .0110 * s) / (.0045 * s)) ** 2) * ss(nz - .004 * s, nz + .004 * s, z) * ss(z0 + .006 * s, nz + .012 * s, z)
    if f['mouth']:
        mz, mw, cv = f['mouth']; q = z - mz - cv * x * x; g = ss(1.3, .6, ax / mw)
        d += .10 * g * np.exp(-((q + .0145 * s) / (.0045 * s)) ** 2)
        C = C + ((np.array([.86, .42, .42]) * (.35 + .75 * C)) - C) * (.30 * g * np.exp(-((q + .0008 * s) / (.0075 * s)) ** 2) * skin * (0 if f.get('open') or mw < .016 else 1))[:, None]      # 唇の血色
    return C * (1 - (np.clip(d, 0, .4) * skin)[:, None] * [.55, .95, 1.])


def wet(f, P):
    """眼球の画素(つやを付ける所)"""
    x, z = local(f, P); X, v, up, dn = eye(f, x, z)
    return (v < up) & (v > dn) & (np.abs(X) < 1) & moving(f, x) & (not f.get('glow'))


def box(f, one):
    """展開図に取る四角 (x0, x1, z0, z1)。one=左右が別の絵"""
    x0, z0, x1, z1 = f['eye'][:4]; t, b = depth(f); w = (x1 - x0) / 2; X = x1 + w * 1.0
    s = w / .035
    if f['mouth']: lo = f['mouth'][0] - max(1.1 * w, 1.1 * max(f['mouth'][1], .013 * s) + .026 * s)      # 口がいちばん開いたときのあごまで
    else: lo = min(z0, z1) - b - 1.2 * w
    hi = max(z0, z1, f['brow'] or 0 if not f.get('c') else (f['brow'] or 0)) + t + 1.0 * w
    return (-X if one else 0., X, lo, hi)


def info(f, inv, one):
    """mon3d_face.js へ渡す場所の表。inv=展開図 → 顔の座標"""
    r = lambda v: [round(float(q), 5) for q in v]
    up, dn = lids(f); d = dict(uv=r(inv), eye=r(f['eye'][:4]), up=r(up), dn=r(dn), lash=f['lash'], one=int(one))
    if f['brow']: d['brow'] = f['brow']
    if f['mouth']: d['mouth'] = r(f['mouth'])
    d['skin'] = f.get('skin', round((f['eye'][2] - f['eye'][0]) / .07 * .018, 4))
    if f.get('eyes'): d['eyes'] = 1
    return d
