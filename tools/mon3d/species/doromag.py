"""ドロマグ。溶岩の山を背負う大亀。探検・火山の峡谷の大型。壊れる所=背の火口。"""
import numpy as np
from sculpt import Part, rot
from sculpt import smoothstep as ss
from _big import rgb, mix, half, cracks, rock

NAME = 'doromag'
MOTION = 'tortoise'
CRISP = True
EXTRA = {'glow': .50, 'dim': .62, 'bound': 2.1}
SHADE = (.60, .48, .52)
PALETTE = {
    'skin': (112, 84, 78), 'dark': (58, 42, 46), 'light': (176, 140, 118), 'belly': (196, 138, 92),
    'rock': (84, 74, 78), 'rockd': (38, 32, 40), 'rockl': (148, 134, 130),
    'lava': (255, 118, 22), 'hot': (255, 226, 112), 'deep': (196, 36, 16), 'horn': (226, 204, 176), 'hornd': (120, 88, 76),
    'eye': (255, 204, 60), 'black': (26, 14, 18),
}
COL = {k: rgb(*v) for k, v in PALETTE.items()}
BONES = {
    'hips':   (None,    (0, .62, .62), (0, .36, .72)), 'spine': ('hips', (0, .36, .72), (0, -.05, .80)), 'chest': ('spine', (0, -.30, .76), (0, -.62, .76)),
    'neck':   ('chest', (0, -.70, .76), (0, -1.00, .86)), 'head': ('neck', (0, -1.00, .88), (0, -1.44, .92)), 'jaw': ('head', (0, -1.06, .78), (0, -1.46, .72)),
    'thighL': ('hips',  (.50, .60, .66), (.66, .56, .38)), 'shinL': ('thighL', (.66, .56, .38), (.70, .64, .13)), 'footL': ('shinL', (.70, .64, .13), (.72, .44, .05)),
    'fthighL': ('chest', (.52, -.52, .68), (.72, -.50, .40)), 'fshinL': ('fthighL', (.72, -.50, .40), (.76, -.60, .13)), 'ffootL': ('fshinL', (.76, -.60, .13), (.78, -.80, .05)),
    'tail1': ('hips', (0, .98, .52), (0, 1.26, .40)), 'tail2': ('tail1', (0, 1.26, .40), (0, 1.62, .34)),
}
BONE_R = {'hips': .34, 'spine': .36, 'chest': .34, 'neck': .20, 'head': .24, 'jaw': .10, 'thigh': .19, 'shin': .16, 'foot': .16, 'fthigh': .19, 'fshin': .16, 'ffoot': .16, 'tail1': .15, 'tail2': .13}
TEXEL = {'head': 1.7, 'jaw': 1.2, 'eyes': 2.4, 'horns': 1.1, 'cone': 1.1, 'plates': .95}
LOOSE = 'none'
TOP = np.array([0, .16, 1.0])      # 山の軸


def ring(a, r, z):
    """山の軸のまわりの点。a=度(0=正面 / 180=真後ろ)"""
    t = np.radians(a); return np.array([np.sin(t) * r, TOP[1] - np.cos(t) * r * 1.10, z])


def parts():
    m = dict(mirror=True)
    c = Part('cone', voxel=.0095, tris=2600, bone='spine')      # 山そのもの。すき間から溶岩がのぞく
    c.ball((0, .14, .80), (.98, 1.08, .42), mat='lava'); c.ball((0, .14, .62), (.90, 1.0, .24), k=.05, mat='rock'); c.cone((0, .16, .95), (0, .16, 1.78), .78, .27, k=.10, mat='lava'); c.ball((0, .16, 1.90), (.215, .215, .27), k=.03, cut=True, mat='hot')
    for x, y, z, r in ((.52, -.26, 1.18, .15), (.58, .56, 1.16, .16)): c.cone((x * .8, y * .9 + .02, z - .24), (x * 1.08, y * 1.08 - .01, z + .10), r * 1.5, r * .62, k=.05, mat='rock', **m); c.ball((x * 1.10, y * 1.10 - .01, z + .15), (r * .48,) * 3, k=.01, cut=True, mat='hot', **m)
    p = Part('plates', voxel=.0085, tris=7000, bone='spine'); g = np.random.default_rng(4)      # 山肌の岩。4段を互い違いに積む
    for z, r, n, h, w, tilt, off in ((.88, .93, 12, .19, .250, 34, 0), (1.12, .77, 11, .19, .215, 38, .5), (1.36, .575, 9, .18, .200, 30, 0), (1.60, .40, 8, .17, .160, 20, .5)):
        for i in range(n):
            a = (i + off) * 360 / n
            if a > 180.5: continue
            q = ring(a, r, z + g.uniform(-.03, .03)); s = g.uniform(.86, 1.08); R = rot(0, 0, a) @ rot(-tilt, 0, 0) @ rot(0, g.uniform(-9, 9), 0); x = a % 180 > 1
            p.block(q, (w * s, .125, h * s), R, taper=(.80, .85), chip=.42, seed=int(z * 100) + i, k=.004, mat='rock', mirror=x)
    for i in range(7):      # 火口のふち。壊れると欠ける
        a = i * 360 / 12
        if a <= 181: p.block(ring(a, .285, 1.80 + (.05 if i % 2 else 0)), (.095, .085, .16), rot(0, 0, a) @ rot(-8, 0, 0), taper=(.55, .6), chip=.4, seed=i + 50, k=.006, mat='rock', mirror=0 < a < 180)
    for i in range(9):      # 甲羅のふちの大きなとがり
        a = 14 + i * 19; q = ring(a, 1.02, .66); d = ring(a, 1.24, .60 + .05 * (i % 2)) - q; p.cone(q - d * .4, q + d, .135, .030, k=.02, mat='rock', **m)
    b = Part('body', voxel=.0095, tris=3400); b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot', 'tail1', 'tail2']
    b.ball((0, .12, .58), (.76, .88, .26), mat='skin'); b.chain([(0, -.62, .70, .27), (0, -.86, .76, .235), (0, -1.05, .86, .215)], n=4, k=.09, mat='skin')
    for y0, s in ((.58, 1), (-.52, -1)):
        x = .02 if s > 0 else .06; b.chain([(.46 + x, y0, .62, .25), (.63 + x, y0 - .03, .40, .225), (.68 + x, y0 + (.04 if s > 0 else -.06), .16, .205)], n=4, k=.07, mat='skin', **m); b.ball((.70 + x, y0 + (-.02 if s > 0 else -.14), .085), (.225, .245, .090), k=.06, mat='skin', **m)
    b.chain([(0, .86, .56, .22), (0, 1.12, .45, .155), (0, 1.36, .38, .11), (0, 1.56, .35, .085)], n=4, k=.07, mat='skin')
    for j in range(5): b.ball((0, .98 + .13 * j, .69 - .055 * j), (.060 - .006 * j, .060, .085 - .009 * j), rot(30, 0, 0), k=.010, mat='rock')
    b.block((0, 1.66, .37), (.16, .17, .13), rot(8, 0, 0), taper=(.8, .8), chip=.5, seed=3, k=.02, mat='rock')
    for i, (y0, z0, sc) in enumerate(((-.60, .44, 1), (-.66, .26, .85), (.52, .44, 1), (.56, .26, .85))):      # 脚の前の岩のうろこ
        for dx in (-.10, .06): b.ball((.755 + dx + .03 * (i % 2), y0 - .155 * sc - .02, z0), (.085 * sc, .045, .080 * sc), rot(12, 0, 18), k=.006, mat='rock', **m)
    n = Part('nails', voxel=.0065, tris=900); n.bones = ['foot', 'ffoot']
    for y0, x0 in ((.36, .72), (-.86, .76)):
        for dx in (-.13, 0, .13): n.cone((x0 + dx, y0 - .02 - .02 * (dx == 0), .075), (x0 + dx * 1.15, y0 - .145 - .03 * (dx == 0), .030), .066, .014, k=.004, mat='horn', **m)
    h = Part('head', voxel=.0062, tris=2400, bone='head')
    h.ball((0, -1.10, .94), (.235, .25, .200), mat='skin'); h.ball((0, -1.30, .925), (.190, .22, .150), k=.07, mat='skin'); h.box((.105, -1.20, 1.055), (.105, .15, .050), rot(12, 20, -14), round=.04, k=.035, mat='rock', **m)
    h.cone((0, -1.36, .935), (0, -1.545, .865), .140, .050, k=.03, mat='horn'); h.cone((0, -1.525, .88), (0, -1.575, .765), .052, .010, k=.02, mat='horn'); h.ball((.195, -1.17, .905), (.05, .075, .065), k=.02, mat='rock', **m)
    h.ball((0, -1.34, .755), (.150, .24, .072), k=.02, cut=True, mat='black'); h.block((0, -1.05, 1.135), (.105, .135, .055), rot(14, 0, 0), taper=(.7, .7), chip=.4, seed=9, k=.02, mat='rock')
    j = Part('jaw', voxel=.0062, tris=900, bone='jaw'); j.ball((0, -1.18, .775), (.185, .22, .085), mat='skin'); j.cone((0, -1.26, .775), (0, -1.50, .790), .125, .040, k=.03, mat='horn'); j.ball((0, -1.30, .850), (.105, .20, .045), k=.012, cut=True, mat='black')
    t = Part('horns', voxel=.0062, tris=1100, bone='head'); t.chain([(.165, -1.02, 1.07, .072), (.27, -.95, 1.19, .062), (.36, -1.02, 1.31, .044), (.375, -1.15, 1.40, .006)], n=5, k=.006, mat='horn', **m); t.chain([(.185, -1.20, .82, .050), (.265, -1.27, .775, .042), (.285, -1.41, .80, .028), (.265, -1.50, .87, .004)], n=5, k=.006, mat='horn', **m)
    e = Part('eyes', voxel=.0036, tris=360, bone='head'); e.ball((.158, -1.275, .985), (.036, .050, .040), rot(0, 0, 24), mat='eye', **m)
    return [c, p, b, n, h, j, t, e]


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def lava(P, noise, a, r):
    """溶岩の明るさ。熱い所は黄色、冷めた所は赤黒い皮が張る"""
    q = half(P); n = .6 * noise(q * 6) + .4 * noise(q * 14); C = mix(np.tile(COL['deep'], (len(P), 1)), COL['lava'], ss(.30, .50, n)); C = mix(C, COL['hot'], ss(.52, .68, n)); return C


def paint(part, P, N, C_, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = half(P); near = lambda k: ss(.30, .10, np.abs(C_ - COL[k]).sum(1))
    if part == 'cone':
        c = lava(P, noise, 0, 0); crust = 1 - np.maximum(cracks(noise, q, 3.4, .10), ss(1.45, 1.75, z)); crust = np.maximum(crust, ss(.90, .74, z)); c = mix(c, COL['rockd'], .96 * crust); c = mix(c, COL['hot'], near('hot')); rk = rock(np.tile(COL['rock'], (len(P), 1)), P, N, noise, COL['rockd'], COL['rockl']); rk = mix(rk, COL['lava'], cracks(noise, q, 3.2, .05)); return mix(c, rk, near('rock') * ss(.10, .25, np.abs(C_ - COL['lava']).sum(1)))
    if part == 'plates':
        c = rock(C_, P, N, noise, COL['rockd'], COL['rockl'], 4.); r = np.hypot(x, (y - TOP[1]) / 1.10); a = np.degrees(np.arctan2(x, -(y - TOP[1])))
        w = 9 * (noise(np.c_[z * 4, a * 0, a * 0 + 3]) - .5) * 2; h = ss(.62, 1.0, z)
        for a0, wd in ((22, 6), (88, 4.5), (150, 5)):      # 火口から流れ落ちる溶岩の筋
            d = np.abs(a - a0 - w) * r / .5; s = ss(wd + 2, wd, d) * h; c = mix(c, COL['rockd'], .8 * ss(wd + 7, wd + 2, d) * h); c = mix(c, lava(P, noise, a, r), s)
        base = r - np.interp(z, [.6, .9, 1.2, 1.5, 1.8], [.90, .86, .64, .42, .20]); c = mix(c, COL['deep'], .75 * ss(.02, -.05, base) * (z > .7)); c = mix(c, COL['lava'], .85 * ss(-.03, -.08, base) * (z > .7))
        c = mix(c, COL['lava'], .9 * cracks(noise, q, 2.6, .020) * ss(.75, .95, z)); return mix(c, rgb(210, 200, 196), .30 * ss(.55, .9, N[:, 2]) * ss(1.2, 1.7, z))
    if part in ('body', 'head', 'jaw'):
        k = near('rock'); s = mix(C_, COL['dark'], .55 * ss(.1, -.7, N[:, 2])); s = mix(s, COL['dark'], .45 * ss(.58, .34, noise(q * 13))); s = mix(s, COL['light'], .40 * ss(.4, .95, N[:, 2])); s = mix(s, COL['dark'], .7 * cracks(noise, q, 6., .030))
        if part == 'body': fold = np.abs((z * 1.0 + .25 * np.abs(y)) % .085 - .042); s = mix(s, COL['dark'], .45 * ss(.012, .003, fold) * ss(.48, .36, z)); s = mix(s, COL['lava'], .85 * cracks(noise, q + 3, 3.0, .016) * ss(.70, .50, z) * ss(.12, .24, z)); s = mix(s, COL['belly'], .5 * ss(.35, .2, x) * ss(-.55, -.75, y) * ss(.3, -.4, N[:, 2]))
        s = mix(s, rock(np.tile(COL['rock'], (len(P), 1)), P, N, noise, COL['rockd'], COL['rockl'], 6.), k); hn = near('horn')
        if part != 'body':
            s = mix(s, mix(np.tile(COL['horn'], (len(P), 1)), COL['hornd'], .8 * ss(-1.42, -1.33, y) + .5 * ss(.6, .35, noise(q * [30, 6, 30]))), hn); s = mix(s, COL['black'], near('black') * ss(.45, .3, np.abs(C_ - COL['black']).sum(1))); s = mix(s, COL['deep'], .8 * near('black') * ss(-1.30, -1.15, y))
        if part == 'head': s = mix(s, COL['black'], ss(.017, .010, np.hypot(x - .040, (y + 1.50) * .8 + (z - .925) * .5)) * (z > .90)); s = mix(s, COL['black'], .8 * ss(.075, .058, np.hypot((x - .158), (z - .985) * 1.2)) * (y < -1.2))
        return s
    if part in ('horns', 'nails'):
        d = ss(1.10, 1.30, z) if part == 'horns' else ss(-.0, -.1, y); c = mix(C_, COL['hornd'], .65 * ss(.55, .3, noise(q * [22, 22, 22]))); return mix(mix(c, COL['hornd'], .75 * ss(.30, .20, x) * ss(.9, 1.1, z)), COL['hornd'], .5 * ss(.2, -.5, N[:, 2]))
    if part == 'eyes':
        c = mix(C_, COL['lava'], ss(.018, .034, np.abs(z - .985))); return mix(c, COL['black'], ss(.010, .006, np.abs(y + 1.302)))
    return C_


def detail(part, HP, HN, Scales, noise):
    r = .30 if part in ('horns', 'nails') else .2 if part == 'eyes' else .9

    def f(q):
        n = len(q); w = half(q); h = np.zeros(n)
        if part in ('plates', 'cone', 'body', 'head', 'jaw'): h = .0050 * noise(w * 11) + .0026 * noise(w * 27) - .006 * cracks(noise, w, 6. if part in ('body', 'head') else 4., .03)
        return h, np.ones(n), np.full(n, .5), np.full(n, r)
    return f
