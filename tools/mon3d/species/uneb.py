"""ウネビ。地面を泳ぐ岩の大百足。探検・草原の盆地の大型。壊れる所=背の岩板。"""
import numpy as np
from sculpt import Blade, Part, rot, spline
from sculpt import smoothstep as ss
from _big import rgb, mix, half, cracks, rock

NAME = 'uneb'
MOTION = 'centipede'
CRISP = True
EXTRA = {'glow': .48, 'dim': .64, 'bound': 2.6}
SHADE = (.56, .54, .60)
PALETTE = {
    'chitin': (88, 44, 36), 'chitd': (42, 22, 26), 'chitl': (164, 92, 56), 'joint': (196, 118, 66), 'leg': (176, 92, 42), 'legd': (84, 32, 26), 'tip': (52, 28, 28),
    'rock': (150, 142, 126), 'rockd': (78, 72, 70), 'rockl': (212, 204, 182), 'moss': (96, 122, 54), 'mossl': (164, 178, 84), 'mossd': (52, 74, 38),
    'fang': (246, 226, 180), 'eye': (255, 190, 40), 'black': (24, 14, 16), 'flower': (255, 246, 214),
}
COL = {k: rgb(*v) for k, v in PALETTE.items()}
# 体の中心線(前から後ろへ): y, z, 太さ。前半分は鎌首をもたげる
LINE = np.array([(-.52, 1.66, .185), (-.34, 1.58, .215), (-.20, 1.40, .240), (-.13, 1.18, .258), (-.08, .95, .272), (.02, .72, .282), (.20, .50, .286), (.45, .37, .280), (.74, .32, .268), (1.02, .30, .250), (1.30, .285, .228), (1.56, .27, .204), (1.80, .255, .176), (2.02, .24, .146)])
SEG = len(LINE)
BONES = {
    'hips': (None, (0, .45, .37), (0, .20, .50)), 'spine': ('hips', (0, .20, .50), (0, .02, .72)), 'chest': ('spine', (0, .02, .72), (0, -.13, 1.18)), 'neck': ('chest', (0, -.13, 1.18), (0, -.34, 1.58)), 'head': ('neck', (0, -.36, 1.60), (0, -.86, 1.66)),
    'jaw': ('head', (0, -.66, 1.56), (0, -.84, 1.46)), 'clawL': ('head', (.13, -.74, 1.55), (.17, -1.04, 1.40)), 'ear1L': ('head', (.09, -.74, 1.76), (.34, -1.02, 2.02)), 'ear2L': ('ear1L', (.34, -1.02, 2.02), (.62, -.92, 2.22)),
    'tail1': ('hips', (0, .60, .34), (0, .88, .31)), 'tail2': ('tail1', (0, .88, .31), (0, 1.16, .29)), 'tail3': ('tail2', (0, 1.16, .29), (0, 1.43, .28)), 'tail4': ('tail3', (0, 1.43, .28), (0, 1.70, .26)), 'tail5': ('tail4', (0, 1.70, .26), (0, 2.12, .24)),
}
HOLD = ['neck', 'neck', 'neck', 'chest', 'chest', 'spine', 'hips', 'hips', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5', 'tail5']      # 節がどの骨に付くか


def leg(i):
    """i 番目の節の脚: 付け根・ひざ・先"""
    y, z, r = LINE[i]; k = np.clip((z - .45) / .7, 0, 1); a = np.array([r * .86, y - .02, z - .05]); fwd = -.10 - .22 * k
    knee = a + [.30 + .04 * (1 - k), fwd * .6, .17 - .03 * k]; tip = np.array([a[0] + .52 - .10 * k, y + fwd * 1.5, .012]) if z < .55 else a + [.44 - .06 * k, fwd * 1.7, -.30]
    return a, knee, tip


LEGS = range(2, SEG - 1)
for n_, i_ in enumerate(LEGS): a_, k_, t_ = leg(i_); BONES[f'lg{n_ + 1:02d}L'] = (HOLD[i_], tuple(a_), tuple(t_))
HEAD = ((0, -.40, 1.62), 1.22)
BONE_XF = {k: HEAD for k in ('head', 'jaw', 'clawL', 'ear1L', 'ear2L')}
BONE_R = {'hips': .24, 'spine': .24, 'chest': .26, 'neck': .22, 'head': .22, 'jaw': .06, 'claw': .08, 'ear1': .05, 'ear2': .05, **{f'tail{i}': .19 for i in range(1, 6)}, **{f'lg{i:02d}': .08 for i in range(1, 20)}}
TEXEL = {'head': 1.6, 'eyes': 2.6, 'fang': 1.2, 'plate': 1.05, 'moss': .9, 'legs': .85}
TRUNK = ['hips', 'spine', 'chest', 'neck', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5']


def frame(i):
    """節の向き: 進む向き(前)・背の向き"""
    a, b = LINE[max(i - 1, 0)], LINE[min(i + 1, SEG - 1)]; d = np.array([0, a[0] - b[0], a[1] - b[1]]); d /= np.linalg.norm(d); return d, np.array([0, -d[2], d[1]]) * -1


def tilt(i): d, _ = frame(i); return np.degrees(np.arctan2(-d[2], -d[1]))      # 水平から前へもたげた角度


def parts():
    m = dict(mirror=True)
    b = Part('body', voxel=.0084, tris=2600); b.bones = TRUNK
    for i, (y, z, r) in enumerate(LINE[1:], 1):
        R = rot(tilt(i), 0, 0); b.ball((0, y, z), (r * 1.02, .165, r * .86), R, k=.012, mat='chitin')
        if i: py, pz, pr = LINE[i - 1]; b.ball((0, (y + py) / 2, (z + pz) / 2), (r * .84, .12, r * .70), R, k=.02, mat='joint')
    p = Part('plate', voxel=.0078, tris=5600); p.bones = TRUNK; g = np.random.default_rng(7)      # 背の岩板。中央の大きい1枚と左右の1枚ずつ
    ms = Part('moss', voxel=.0070, tris=2000); ms.bones = TRUNK
    for i, (y, z, r) in enumerate(LINE[1:], 1):
        d, up = frame(i); up = -up if up @ np.array([0, .3, 1]) < 0 else up; c = np.array([0, y, z]); T = tilt(i); s = g.uniform(.94, 1.08)
        R = rot(T + 7, 0, 0); p.block(c + up * r * .86, (r * .84 * s, .175 * s, .135), R, taper=(.62, .72), chip=.45, seed=i, k=.006, mat='rock')
        p.block(c + up * r * .52 + np.array([r * .80, 0, 0]), (r * .60, .160 * s, .115), R @ rot(0, 42, 0), taper=(.7, .7), chip=.42, seed=i + 40, k=.006, mat='rock', **m)
        if i % 2 == 0: p.block(c + up * (r * .86 + .19) - d * .05, (r * .30, .085, .19), R @ rot(-26, 0, 0), taper=(.45, .5), chip=.5, seed=i + 80, k=.01, mat='rock')      # 背のとがった岩
        for k in range(3):      # こけと草
            x = g.uniform(.02, r * .62); a = c + up * (r * .86 + .118) + [x, 0, -.02 * x / r] + d * g.uniform(-.10, .10); ms.ball(a, (g.uniform(.05, .09), g.uniform(.045, .075), .026), R, k=.016, mat='moss', **m)
            for q in range(2): e = up * g.uniform(.10, .17) + [g.uniform(-.05, .05), 0, 0] - d * g.uniform(.02, .07); w = a + [g.uniform(-.03, .03), 0, 0]; ms.add(Blade(w, w + e, .014, .003, .006, .004, d), k=.003, mat='mossl', **m)
    l = Part('legs', voxel=.0070, tris=4400); l.bones = [f'lg{n + 1:02d}' for n in range(len(LEGS))]
    for i in LEGS: a, k, t = leg(i); u = (LINE[i][2] / .286) ** .8; l.chain([(*(a - [.05, 0, 0]), .066 * u), (*((a + k) / 2 + [0, 0, .035]), .054 * u), (*k, .050 * u)], n=3, k=.008, mat='leg', **m); l.ball(k, (.056 * u,) * 3, k=.008, mat='legd', **m); l.chain([(*k, .046 * u), (*(k * .45 + t * .55 + [.05, 0, .02]), .034 * u), (*t, .004)], n=3, k=.006, mat='leg', **m)
    h = Part('head', voxel=.0062, tris=2400, bone='head')
    h.ball((0, -.62, 1.68), (.245, .245, .150), rot(6, 0, 0), mat='chitin'); h.ball((0, -.80, 1.635), (.170, .130, .100), k=.05, mat='chitin'); h.ball((.150, -.62, 1.62), (.12, .17, .095), k=.05, mat='chitin', **m)
    h.block((0, -.585, 1.80), (.185, .200, .070), rot(-6, 0, 0), taper=(.66, .72), chip=.45, seed=31, k=.008, mat='rock'); h.block((.155, -.72, 1.775), (.085, .110, .045), rot(-10, 26, 16), taper=(.7, .7), chip=.45, seed=33, k=.008, mat='rock', **m)
    h.cone((.10, -.60, 1.85), (.17, -.40, 2.05), .060, .010, k=.02, mat='rock', **m); h.cone((0, -.56, 1.86), (0, -.36, 2.10), .062, .010, k=.02, mat='rock')
    e = Part('eyes', voxel=.0040, tris=420, bone='head'); e.ball((.165, -.785, 1.700), (.050, .046, .040), rot(0, 0, 30), mat='eye', **m); e.ball((.085, -.865, 1.690), (.028, .024, .024), mat='eye', **m); e.ball((.222, -.690, 1.690), (.026, .030, .024), mat='eye', **m)
    f = Part('fang', voxel=.0058, tris=1200, bone='claw'); f.chain([(.12, -.70, 1.555, .075), (.215, -.84, 1.505, .070), (.215, -1.00, 1.435, .048), (.085, -1.10, 1.375, .005)], n=6, k=.006, mat='fang', **m)
    j = Part('jaw', voxel=.0060, tris=360, bone='jaw'); j.ball((0, -.70, 1.545), (.115, .15, .050), rot(12, 0, 0), mat='legd'); j.cone((.045, -.80, 1.525), (.030, -.90, 1.470), .026, .006, k=.006, mat='fang', **m)
    a = Part('feeler', voxel=.0050, tris=900); a.bones = ['ear1', 'ear2']; a.chain([(.09, -.76, 1.74, .024), (.20, -.96, 1.90, .020), (.36, -1.04, 2.04, .017), (.52, -1.00, 2.15, .013), (.70, -.88, 2.24, .004)], n=5, k=.004, mat='leg', **m)
    t = Part('sting', voxel=.0060, tris=800, bone='tail5'); t.chain([(.07, 2.06, .25, .070), (.17, 2.28, .30, .052), (.19, 2.48, .44, .006)], n=5, k=.01, mat='fang', **m)
    for v in (h, e, f, j, a): v.xf = HEAD
    return [b, p, ms, l, h, e, f, j, a, t]


def sheets(): return []


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C_, noise):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; q = half(P); near = lambda k: ss(.30, .10, np.abs(C_ - COL[k]).sum(1)); one = lambda k: np.tile(COL[k], (len(P), 1))
    def shell(c):
        c = mix(c, COL['chitd'], .60 * ss(.15, -.6, N[:, 2])); c = mix(c, COL['chitl'], .50 * ss(.45, .9, N[:, 2])); return mix(c, COL['chitd'], .35 * ss(.55, .3, noise(q * 18)))
    if part == 'body':
        c = shell(C_); j = near('joint'); d = np.min([np.hypot(y - a, z - b) for a, b, _ in LINE], 0); c = mix(c, COL['chitd'], .6 * ss(.10, .16, d) * (1 - j)); front = ss(.2, -.4, N[:, 1] + N[:, 2] * .4); c = mix(c, COL['joint'], .60 * front * ss(.22, .10, x) * (1 - j)); return mix(c, COL['chitd'], .5 * front * ss(.012, .006, np.abs(x - .09)))
    if part == 'plate':
        c = rock(C_, P, N, noise, COL['rockd'], COL['rockl'], 4.5); band = np.abs((z * 1.2 + y * .5 + .12 * noise(q * 4)) % .16 - .08); c = mix(c, rgb(176, 132, 96), .45 * ss(.03, .01, band)); m = ss(.50, .62, noise(q * 7) + .25 * (N[:, 2] - .75)); m2 = mix(one('moss'), COL['mossd'], ss(.55, .3, noise(q * 30))); return mix(c, m2, .85 * m * ss(.2, .6, N[:, 2]))
    if part == 'moss': c = mix(C_, COL['mossd'], .6 * ss(.55, .30, noise(q * 28)) + .4 * ss(.3, -.4, N[:, 2])); return mix(c, COL['mossl'], .6 * ss(.55, .75, noise(q * 21)))
    if part == 'legs':
        c = mix(C_, COL['legd'], .55 * ss(.2, -.7, N[:, 2])); w = np.full(len(P), 9.)
        for i in LEGS: _, k, t = leg(i); d = t - k; s = np.clip((q - k) @ d / (d @ d), 0, 1); r = np.linalg.norm(q - k - s[:, None] * d, axis=1); w = np.where(r < .09, np.minimum(w, 1 - s), w)
        return mix(c, COL['tip'], .92 * ss(.62, .30, w))
    if part == 'head':
        k = near('rock'); c = shell(C_); c = mix(c, COL['joint'], .5 * ss(1.62, 1.55, z)); c = mix(c, rock(one('rock'), P, N, noise, COL['rockd'], COL['rockl'], 6.), k); c = mix(c, COL['black'], .85 * ss(.090, .068, np.hypot((x - .165), (z - 1.70) * 1.35)) * ss(-.66, -.72, y) * (1 - k)); m = ss(.55, .66, noise(q * 9)) * k * ss(.3, .7, N[:, 2]); return mix(c, COL['moss'], .85 * m)
    if part == 'jaw': return mix(C_, COL['chitd'], .5 * ss(.2, -.6, N[:, 2]))
    if part in ('fang', 'sting'): s = ss(-.80, -.98, y) if part == 'fang' else ss(2.18, 2.36, y); c = mix(one('legd'), COL['fang'], s); c = mix(c, COL['tip'], ss(-1.03, -1.09, y) if part == 'fang' else ss(2.40, 2.47, y)); return mix(c, COL['chitd'], .35 * ss(.55, .3, noise(q * 26)))
    if part == 'feeler': return mix(C_, COL['legd'], .8 * ss(.20, .30, np.abs((x * 14) % 1 - .5)))
    if part == 'eyes': c = mix(C_, rgb(255, 240, 150), ss(.2, .9, N[:, 2])); return mix(c, rgb(210, 70, 20), .8 * ss(.1, -.7, N[:, 2]))
    return C_


def detail(part, HP, HN, Scales, noise):
    r = {'eyes': .12, 'fang': .3, 'sting': .3, 'plate': .9, 'moss': .9}.get(part, .42)

    def f(q):
        n = len(q); w = half(q); h = np.zeros(n)
        if part in ('plate', 'head'): h = .0045 * noise(w * 12) + .0025 * noise(w * 30) - .006 * cracks(noise, w, 4.5, .03)
        return h, np.ones(n), np.full(n, .5), np.full(n, r)
    return f
