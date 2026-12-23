"""ワーム(属性 warm)。重なる甲に覆われた、大きな牙の虫。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'warm'
MOTION = 'crawler'
PALETTE = {'skin': (190, 122, 66), 'dark': (74, 42, 30), 'cream': (246, 228, 196), 'sand': (222, 190, 146), 'tusk': (244, 246, 250), 'horn': (240, 224, 188), 'eye': (56, 26, 18), 'mouth': (212, 96, 78), 'black': (24, 14, 12)}
SHADE = (.46, .33, .26)
BONES = {
    'hips':  (None,    (0, .34, .50), (0, .05, .52)),
    'spine': ('hips',  (0, .10, .50), (0, -.16, .50)),
    'chest': ('spine', (0, -.16, .50), (0, -.44, .50)),
    'head':  ('chest', (0, -.46, .50), (0, -.96, .46)),
    'jaw':   ('head',  (0, -.52, .30), (0, -1.02, .22)),
    'clawL': ('head',  (.62, -.62, .40), (.66, -1.00, .22)),
    'tail1': ('hips',  (0, .52, .46), (0, .84, .38)),
    'tail2': ('tail1', (0, .84, .38), (0, 1.14, .34)),
}
BONE_R = {'hips': .45, 'spine': .45, 'chest': .45, 'head': .4, 'jaw': .2, 'claw': .12, 'tail1': .4, 'tail2': .25}
TEXEL = {'head': 1.4, 'jaw': 1.3, 'eyes': 2.2, 'tusk': .9, 'feet': .6}


def parts():
    b = Part('body', voxel=.0120, tris=3400); b.bones = ['hips', 'spine', 'chest', 'tail1', 'tail2']
    b.ball((0, -.18, .54), (.80, .56, .66), k=.05); b.ball((0, .22, .52), (.80, .56, .66), k=.12); b.ball((0, .66, .42), (.60, .46, .48), k=.14); b.ball((0, .98, .33), (.34, .30, .28), k=.12)
    b.box((0, .2, -.30), (1.2, 1.6, .36), k=.06, cut=True, mat='cream')
    f = Part('feet', voxel=.0120, tris=900); f.bones = ['hips', 'spine', 'chest', 'tail1']
    for y, x in ((-.44, .52), (-.12, .58), (.22, .58), (.54, .48), (.82, .32)): f.cone((x, y, .20), (x + .06, y - .03, .055), .105, .075, k=.03, mat='dark', mirror=True)
    h = Part('head', voxel=.0095, tris=1700, bone='head')
    h.ball((0, -.52, .50), (.70, .48, .50), k=.04); h.ball((0, -.74, .42), (.56, .32, .28), k=.12); h.ball((.50, -.66, .56), (.17, .20, .19), k=.06, mirror=True)
    h.box((0, -.7, -.02), (1.0, .8, .30), k=.03, cut=True, mat='mouth')
    for x, y, z, r in ((.70, -.52, .46, .125), (.76, -.42, .34, .115), (.66, -.66, .33, .10)): h.ball((x, y, z), (r, r, r * .9), k=.02, mat='dark', mirror=True)
    for i in range(8):          # 上あごのぎざぎざ
        x = .04 + i * .066; h.cone((x, -1.000 + .55 * x * x + .02, .310), (x, -1.030 + .55 * x * x + .02, .236), .034, .002, k=.004, mat='cream', mirror=True)
    j = Part('jaw', voxel=.0095, tris=800, bone='jaw')
    j.ball((0, -.66, .27), (.55, .36, .19), k=.03, mat='cream'); j.box((0, -.7, .62), (.9, .8, .34), k=.02, cut=True, mat='mouth')
    for i in range(7):
        x = .072 + i * .066; j.cone((x, -.955 + .55 * x * x + .02, .255), (x, -.975 + .55 * x * x + .02, .322), .032, .002, k=.004, mat='cream', mirror=True)
    e = Part('eyes', voxel=.0065, tris=420, bone='head')
    e.ball((.445, -.845, .610), (.085, .070, .095), rot(0, -6, 28), k=.001, mat='eye', mirror=True); e.ball((.560, -.800, .470), (.046, .040, .050), k=.001, mat='eye', mirror=True)
    t = Part('tusk', voxel=.0075, tris=560, bone='claw')
    t.chain([(.62, -.64, .42, .105), (.70, -.84, .44, .105), (.70, -1.03, .34, .080), (.62, -1.15, .20, .045), (.53, -1.19, .08, .004)], k=.02, mat='tusk', mirror=True)
    n = Part('horn', voxel=.0085, tris=380, bone='tail2')
    n.chain([(0, .92, .46, .15), (0, 1.02, .68, .105), (0, 1.09, .92, .060), (0, 1.12, 1.20, .004)], k=.03, mat='horn')
    return [b, f, h, j, e, t, n]


def sheets(): return []
def plate(P): return ((P[:, 1] + .10 * np.abs(P[:, 0]) ** 1.5 * 2 + 3) / .148) % 1.0


def displace(part, P, N):
    if part == 'body':       # 前から後ろへ重なる甲
        up = ss(.16, .26, P[:, 2]); f = plate(P); return up * (.052 * f ** 1.4 - .010)
    return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    spot = lambda cx, cy, cz, r: ss(r, r * .78, np.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2))
    if part == 'body':
        up = ss(.17, .24, z); f = plate(P)
        s = mix(np.tile(col['cream'], (len(P), 1)), col['skin'], ss(.18, .62, f + .18 * noise(P * [14, 5, 14]))); s = mix(s, col['dark'], ss(.70, .94, f + .15 * noise(P * [20, 6, 20])))
        s = mix(s, col['dark'], .5 * ss(.60, .25, z) * ss(.3, .8, noise(P * [22, 6, 5]))); C = C + (s - C) * up[:, None]
    elif part == 'head':
        k = (C[:, 0] < .85) & (C[:, 0] > .5)
        C = mix(C, col['cream'], ss(.56, .47, z + .05 * noise(P * 9) - .25 * ss(.2, .55, x) * 0) * ss(-.5, -.64, y) * k)
        for cx, cy, cz, r in ((0, -.72, .90, .14), (0, -.52, .98, .10), (.32, -.62, .90, .062), (.46, -.52, .83, .070), (.22, -.44, .96, .05)): C = mix(C, col['dark'], .9 * spot(cx, cy, cz, r) * k)
        ln = np.abs(z - .72 - .16 * np.abs(np.sin(x * 9))); C = mix(C, col['cream'], .55 * ss(.013, .004, ln) * ss(-.5, -.7, y) * k)
        C = mix(C, col['dark'], .55 * ss(.150, .105, np.sqrt((x - .445) ** 2 + (z - .61) ** 2)) * ss(-.6, -.7, y) * k)
    elif part == 'jaw': C = mix(C, col['sand'], .5 * ss(.25, .10, z) * (C[:, 1] > .6))
    elif part == 'eyes':
        C = mix(C, np.array([150, 80, 46]) / 255, .7 * ss(.60, .53, z) * ss(.5, .49, x)); C = mix(C, np.ones(3), ss(.026, .018, np.sqrt((x - .425) ** 2 + (z - .650) ** 2))); C = mix(C, np.ones(3), ss(.014, .009, np.sqrt((x - .552) ** 2 + (z - .492) ** 2)))
    elif part == 'tusk': C = mix(C, np.array([176, 190, 214]) / 255, .6 * ss(.4, .8, noise(P * [30, 8, 8])) + .4 * ss(-.72, -.64, y))
    elif part == 'horn': C = mix(C, col['skin'], .7 * ss(.62, .46, z)); C = mix(C, col['sand'], .5 * ss(.3, .7, noise(P * [8, 8, 40])))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .07))
    if part in ('tusk', 'horn'): return lambda q: (noise(q * [60, 60, 14]) * .0022, np.ones(len(q)), noise(q * 14), np.full(len(q), .3))

    def f(q):
        g = noise(q * [60, 12, 60]); return g * .0040 + noise(q * 95) * .0016, .72 + .28 * g, .6 * g + .4 * noise(q * 24), np.full(len(q), .50)
    return f
