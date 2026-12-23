"""月牙の獣(ライガーのSSR)。白から淡い青の毛並みに、藍色の三日月の紋。耳の外に大きな羽毛が広がり、尾は細く長い縞。赤紫の爪。"""
import numpy as np
import spark_v1 as B
import human as H
from sculpt import Part, rot, tuft, feather, smoothstep as ss
from spark_v1 import MOTION, BONES as SB, BONE_R

NAME = 'garurumon_ssr'
EXTRA = {'glow': .32, 'dim': .78, 'bound': 1.9}
PALETTE = B.PALETTE
PALETTE.update({'skin': (176, 194, 238), 'dark': (66, 66, 150), 'light': (226, 232, 250), 'white': (240, 243, 253), 'shade': (138, 150, 204), 'ear': (150, 170, 226), 'eard': (86, 92, 160), 'nose': (44, 42, 60), 'eye': (255, 164, 34), 'claw': (164, 62, 122), 'mouth': (120, 24, 48), 'fea': (240, 243, 253), 'feb': (206, 216, 246)})
SHADE = (.54, .56, .74)
BONES = {**SB, 'ear1L': ('head', (.10, -.50, 1.72), (.20, -.44, 2.02)), 'tail1': ('hips', (0, .66, 1.10), (0, .90, 1.00)), 'tail2': ('tail1', (0, .90, 1.00), (0, 1.22, 1.00)), 'tail3': ('tail2', (0, 1.22, 1.00), (0, 1.66, 1.30))}
TEXEL = {**B.TEXEL, 'body': 1.2}


def parts():
    o = [p for p in B.parts() if p.name != 'ears']; g = {p.name: p for p in o}; b = g['body']; b.items = [i for i in b.items if not i[0].bounds()[0][1] > .66]
    b.chain([(0, .62, 1.12, .080), (0, .82, 1.02, .056), (0, 1.06, .97, .050), (0, 1.30, 1.03, .054), (0, 1.50, 1.17, .060), (0, 1.62, 1.29, .046), (0, 1.76, 1.44, .002)], k=.03)
    for y, z in ((-.385, .065), (.43, .065)): b.ball((.197, y, z), (.098, .110, .066), k=.03, mirror=True)
    h = g['head']; h.chain([(.030, -.752, 1.592, .014), (.085, -.742, 1.622, .026), (.150, -.680, 1.670, .022)], k=.012, mirror=True); h.ball((.062, -.800, 1.492), (.052, .078, .040), k=.02, mat='white', mirror=True)
    t = g['teeth']                                                                                                          # むき出しの歯
    for y, x, s in ((-.875, .020, .8), (-.845, .066, 1.2), (-.815, .080, .9), (-.785, .092, 1.1), (-.755, .102, .8)): t.cone((x, y, 1.466), (x * 1.04, y - .006, 1.466 - .036 * s), .0115, .0014, k=.001, mat='white', mirror=True)
    r = Part('ears', voxel=.0066, tris=620, bone='ear1'); r.chain([(.095, -.50, 1.70, .062), (.145, -.48, 1.82, .060), (.185, -.45, 1.94, .038), (.215, -.42, 2.08, .003)], n=6, k=.02, mat='ear', mirror=True); r.chain([(.110, -.560, 1.75, .030), (.150, -.535, 1.85, .030), (.185, -.48, 1.96, .010)], n=5, k=.010, cut=True, mat='eard', mirror=True)
    m = g['mane']
    for x, z, d, l in ((.185, 1.60, (1, .1, .10), .24), (.190, 1.53, (1, .1, -.15), .25), (.180, 1.46, (1, .1, -.45), .24), (.155, 1.40, (.8, .0, -.8), .22)): tuft(m, (x, -.56, z), d, l, .052, bend=(0, .2, -.1), k=.012, mirror=True)      # ほおから張り出す毛
    for x in (0, .055, .11): tuft(m, (x, -.56, 1.74), (x * 2.5, .1, 1), .20 - x * .4, .044, bend=(0, .3, 0), k=.010, mirror=x > 0)
    c = g['claws']
    for y in (-.392, .425):
        for dx, dy in ((-.058, .012), (0, 0), (.058, .012)): c.chain([(.197 + dx, y + dy - .060, .075, .028), (.197 + dx * 1.1, y + dy - .120, .055, .021), (.197 + dx * 1.15, y + dy - .165, .008, .002)], n=4, k=.003, mat='claw', mirror=True)
    return o + [r]


def sheets():
    """耳の外に扇のように開く羽毛"""
    out = []
    for i, (z, d, l) in enumerate(((1.74, (.46, .22, .95), .54), (1.70, (.84, .24, .62), .50), (1.65, (1.0, .26, .22), .44), (1.60, (1.0, .28, -.14), .34))): d = np.array(d) / np.linalg.norm(d); out.append(dict(name='fea', mirror=True, sag=.03, res=(4, 8), out='feb', inn='fea', facing=(0, 1, 0), bone='ear1', **feather((.140, -.46 + .025 * i, z), d, np.cross(d, [0, 1, 0]), l, .092, tip=.8)))
    return out


displace = B.displace
# 三日月の紋: (y, z, 半径, 開く向き)
MOONS = [(-.20, 1.20, .085, 20), (-.02, 1.16, .075, 10), (.15, 1.18, .080, 15), (.33, 1.14, .075, 5), (.52, 1.12, .095, 30), (.46, .88, .070, 60), (-.26, .95, .065, 60)]


def moon(a, b, r, deg):
    t = np.radians(deg); q = a * np.cos(t) + b * np.sin(t); return ss(r + .004, r - .004, np.hypot(a, b)) * ss(r * .84 - .004, r * .84 + .004, np.hypot(q - r * .42, -a * np.sin(t) + b * np.cos(t)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; jag = noise(P * [32, 32, 9]) - .5
    if part == 'body':
        tail = ss(.70, .78, y) * ss(.80, .90, z); C = mix(C, col['white'], .9 * ss(.10, -.5, N[:, 2]) * ss(.7, .9, z)); C = mix(C, col['white'], ss(.74, .60, z + .22 * jag)); C = mix(C, col['shade'], .30 * ss(0, -.8, N[:, 2])); C = mix(C, col['white'], tail)
        for a, b, r, d in MOONS: C = mix(C, col['dark'], moon(y - a, z - b, r, d) * ss(.07, .10, x) * (1 - tail))
        for c0 in (.62, .52, .42): C = mix(C, col['dark'], ss(.013, .009, np.abs(z - c0 - .06 * np.abs(x - .19) + .03 * np.sin(y * 9))) * ss(.185, .205, x) * (y < .75))                                         # 脚の輪
        C = mix(C, col['dark'], ss(.020, .014, x) * ss(1.18, 1.22, z) * ss(-.25, -.15, y) * (y < .62)); C = mix(C, col['dark'], tail * ss(.16, .20, np.abs((y * 7.5) % 1 - .5)) * ss(1.60, 1.55, y) * ss(.5, .3, np.abs((y * 7.5) % 1 - .5) * 0)* (np.abs((y * 7.5) % 1 - .5) > .30)); return mix(C, col['dark'], ss(1.58, 1.61, y))
    if part == 'head':
        b = np.linalg.norm(C - col['skin'], axis=1) < .14; f = y < -.55; C = mix(C, col['white'], ss(1.545, 1.52, z) * b); C = mix(C, col['shade'], .35 * ss(.0, -.8, N[:, 2]) * b)
        C = mix(C, col['dark'], np.clip(moon(x, z - 1.700, .046, 90), 0, 1) * f * b); C = mix(C, k((30, 28, 52)), .95 * ss(.054, .046, np.sqrt((x - .100) ** 2 + 3.4 * (z - 1.580 - .5 * (x - .102)) ** 2)) * f * b)
        for c0, w in ((1.655, .030), (1.690, .022)): C = mix(C, col['dark'], ss(.0085, .006, np.abs(z - c0 - .55 * (x - .11))) * ss(.075, .080, x) * ss(.16, .15, x) * f * b)
        for c0 in (1.545, 1.515): C = mix(C, col['dark'], ss(.0075, .005, np.abs(z - c0 - .25 * (x - .15))) * ss(.135, .142, x) * f)
        return C
    if part == 'mane': d = np.sqrt(x ** 2 + ((z - 1.45) * .95) ** 2); C = mix(np.tile(col['white'], (len(P), 1)), col['skin'], .85 * ss(.30, .18, d)); C = mix(C, col['shade'], .5 * ss(.52, .62, noise(P * [24, 14, 24]))); return mix(C, col['dark'], .95 * ss(.375, .395, d + .04 * jag))
    if part == 'ears': return mix(C, col['dark'], .95 * ss(1.955, 1.975, z + .03 * jag) + .9 * ss(.012, .008, np.abs(z - 1.86 - .3 * (x - .15))) * (y > -.53))
    if part == 'eyes': return B.paint(part, P, N, C, noise)
    return C


def detail(part, HP, HN, Scales, noise): f = B.detail(part, HP, HN, Scales, noise); return f if part in ('eyes', 'claws', 'teeth') else (lambda q: (lambda r: (r[0] * .5, .5 + .5 * r[1], r[2], r[3]))(f(q)))


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['shade'], .55 * ss(.030, .012, np.abs(u - .5)) + .25 * ss(.5, .62, noise(np.c_[u * 10, v * 2, u * 0]))); return mix(c, col['dark'], ss(.60, .63, v + .16 * np.abs(u - .5))), lambda q: noise(q * 30) * .003, np.full(len(P), .75)
