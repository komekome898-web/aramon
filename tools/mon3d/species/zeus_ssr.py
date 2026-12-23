"""ゼウス(ガリのSSR)。稲妻の走る生成りの外套に、金の縁取りとひげの仮面。形と動きはガリを元にする。"""
import numpy as np
import god_v1 as B
from sculpt import rot, smoothstep as ss
from god_v1 import MOTION, BONES, BONE_R, sheets, CM

NAME = 'zeus_ssr'
EXTRA = {'glow': .22}
PALETTE = B.PALETTE
PALETTE.update({'skin': (206, 188, 146), 'shade': (150, 130, 88), 'lilac': (170, 152, 112), 'lilacd': (96, 80, 50), 'gold': (206, 138, 12), 'goldd': (98, 54, 2), 'goldl': (255, 226, 96), 'brown': (255, 52, 10), 'black': (196, 132, 16), 'cloth': (186, 168, 128), 'bolt': (255, 246, 150), 'boltd': (255, 196, 20)})
SHADE = (.52, .42, .30)
TEXEL = {**B.TEXEL, 'robe': 1.2}


def parts():
    out = B.parts(); m = next(p for p in out if p.name == 'mask')
    out = [p for p in out if p.name != 'rays']
    m.items = m.items[:1] + [i for i in m.items[1:] if not (i[2] == 'gold' and getattr(getattr(i[0], 's', i[0]), 'ra', 0) > .055)]      # 太陽の光を、細かく鋭い冠に替える
    for i in range(17):
        a = np.radians(90 - i * 13); u, z = np.cos(a), np.sin(a); L = .375 if i % 2 == 0 else .300
        if u > -.01 and i < 16: m.cone(CM + [.13 * u, .040 + .03 * (i % 2), .15 * z], CM + [L * u, .055 + .05 * (i % 2), L * 1.05 * z], .062, .002, k=.004, mat='gold', mirror=u > .01)
    m.chain([(.012, -.205, 1.728, .012), (.060, -.208, 1.752, .017), (.125, -.172, 1.778, .006)], k=.010, mat='gold', mirror=True)        # 怒った眉
    m.chain([(.055, -.195, 1.655, .016), (.095, -.178, 1.620, .018), (.112, -.150, 1.560, .010)], k=.012, mat='gold', mirror=True)         # こけた頬
    for x, l, y in ((0, .205, -.205), (.030, .190, -.203), (.060, .160, -.192), (.090, .120, -.172), (.115, .085, -.145)):                     # ひげの束
        m.chain([(x, y, 1.575, .020), (x * 1.05, y - .022, 1.575 - l * .45, .023), (x * .75, y - .010, 1.575 - l, .003)], n=4, k=.007, mat='gold', mirror=x > 0)
    m.chain([(.008, -.222, 1.612, .014), (.045, -.216, 1.596, .015), (.082, -.196, 1.555, .004)], k=.006, mat='gold', mirror=True)          # 口ひげ
    r = out[0]; rng = np.random.default_rng(4)
    for i in range(11):                    # 破れたすそ
        t = np.radians(-82 + i * 16.5); q = .655; r.cone((q * np.cos(t), .05 + q * np.sin(t), -.02), ((q - .03) * np.cos(t), .05 + (q - .03) * np.sin(t), .10 + .09 * rng.random()), .055, .004, k=.008, cut=True, mat='gold', mirror=True)
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; g = (C[:, 0] - C[:, 2]) > .45; red = (C[:, 1] < .35) & (C[:, 0] > .8)
    if part == 'robe':
        o = C @ [.3, .6, .1] > .70; C = mix(np.where(g[:, None], col['gold'], C), col['shade'], .75 * ss(.42, .75, noise(P * [9, 9, 2])))
        ou0 = ss(-.35, .15, (P[:, 0] * N[:, 0] + (y - .03) * N[:, 1]) / np.hypot(x, y - .03).clip(.05)); rr = np.interp(z, [0, 1.42], [.43, .10]); d = np.hypot(x, y - np.interp(z, [0, 1.42], [-.56, -.20])) - rr; fr = ss(-.02, -.10, y)          # 前の合わせからの距離
        d = np.where(y > .1, x - .045 - .02 * z, d); tr = np.where(y > .1, ss(.075, .068, d) * ss(.0, .008, d) * ss(1.1, 1.05, z), ss(.088, .080, d) * fr); hem = ss(.20, .06, z + .12 * (noise(P * 9) - .5))
        orn = np.abs(noise(np.c_[d * 40, z * 26, z * 0]) - .5); au = mix(np.tile(col['gold'], (len(P), 1)), col['goldd'], ss(.035, .015, orn) + .30 * ss(.45, .8, noise(P * 7)))
        au = mix(au, col['goldl'], ss(.010, .005, np.abs(d - .076)) + ss(.010, .005, np.abs(d - .010))); C = C + (au - C) * np.clip(tr * (z > .02) * np.where(y > .1, ou0, 1), 0, 1)[:, None]; C = mix(C, col['gold'], .65 * hem)
        w = P + .055 * np.c_[noise(P * 6), noise(P * 6 + 5), noise(P * 6 + 11)] + .018 * np.c_[noise(P * 22), noise(P * 22 + 5), noise(P * 22 + 9)]      # 稲妻
        b = np.minimum(np.abs(noise(w * [4.6, 4.6, 2.6] + 20) - .5), 1.35 * np.abs(noise(w * [8, 8, 5] + 60) - .5) + .012 * ss(.45, .6, noise(P * 2 + 8)) * 2); ou = ou0
        C = mix(C, col['boltd'], .85 * ss(.085, .015, b) * ou); return mix(C, col['bolt'], ss(.026, .012, b) * ou)
    if part in ('collar', 'mask'):
        C = np.where(red[:, None], C, mix(C, col['goldd'], .75 * ss(.1, .8, -N[:, 2]) + .45 * ss(.45, .75, noise(P * 9)))); C = np.where(red[:, None], C, mix(C, col['goldl'], .7 * ss(.25, .9, N[:, 2])))
        if part == 'collar': a = np.arctan2(P[:, 0], y - .02) * 5; q = np.abs(noise(np.c_[np.abs(np.sin(a)) * 2.2 + noise(P * 9), z * 15 + 2 * noise(P * 8 + 4), z * 0]) - .5); C = mix(C, col['goldd'], .80 * ss(.020, .008, q) * ss(.02, .03, np.abs(z - 1.165)) * ss(.02, .03, np.abs(z - 1.395)))
    if part == 'hood': C = mix(C, col['shade'], .55 * ss(.42, .8, noise(P * [9, 9, 3])) + .4 * ss(1.62, 1.44, z))
    return C


def detail(part, HP, HN, Scales, noise): return B.detail(part, HP, HN, Scales, noise)
