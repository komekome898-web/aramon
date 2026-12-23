"""ウンディーネ(属性 aqua)。水でできた人魚。体のまわりを水の帯と泡が回る。"""
import numpy as np
import human as H
from sculpt import Part, rot, feather, smoothstep as ss

NAME = 'aqua'
MOTION = 'mermaid'
EXTRA = {'glow': .10, 'bound': 1.5}
PALETTE = {'skin': (142, 212, 252), 'deep': (18, 78, 214), 'tail': (34, 112, 238), 'line': (150, 218, 255), 'hair': (28, 92, 236), 'haird': (10, 40, 158), 'white': (244, 248, 255), 'shade': (166, 196, 240), 'water': (188, 232, 255), 'waterd': (84, 168, 244), 'fout': (40, 118, 240), 'finn': (112, 190, 252)}
SHADE = (.34, .48, .72)
BONES = {k: v for k, v in H.BONES.items() if not k.startswith(('thigh', 'shin', 'foot'))}
BONES.update(H.HAIR)
BONES.update({'tail1': ('hips', (0, .02, .76), (0, .02, .56)), 'tail2': ('tail1', (0, .02, .56), (0, .06, .36)), 'tail3': ('tail2', (0, .06, .36), (0, .15, .19)), 'tail4': ('tail3', (0, .15, .19), (0, .34, .07)), 'orbit': ('hips', (0, .02, .70), (0, .02, .90))})
BONE_R = {**H.BONE_R, 'tail1': .14, 'tail2': .12, 'tail3': .10, 'tail4': .10, 'orbit': .1}
TEXEL = {'head': 2.0, 'hair': 1.0, 'body': 1.0, 'wrap': 1.0, 'water': .6}


def parts():
    b = Part('body', voxel=.0076, tris=2600); b.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'arm', 'fore', 'hand', 'tail1', 'tail2', 'tail3', 'tail4']
    H.body(b, legs=False); b.chain([(0, .02, .90, .108), (0, .015, .76, .142), (0, .015, .58, .128), (0, .05, .40, .096), (0, .12, .23, .064), (0, .24, .115, .040), (0, .36, .065, .028)], k=.05, mat='tail')
    for i in range(3): b.chain([(.375 + i * .008, .0 + i * .012, .86 - i * .03, .016), (.405 + i * .02, .04, .80 - i * .04, .012), (.42 + i * .02, .07, .73 - i * .04, .002)], n=4, k=.012, mirror=True)
    w = Part('wrap', voxel=.0076, tris=1100); w.bones = ['hips', 'spine', 'chest', 'clav']
    w.chain(H.fat(H.TORSO, .016), k=.04, mat='white'); w.cone((.05, .02, 1.215), (.135, .02, 1.20), .062, .058, k=.03, mat='white', mirror=True); w.chain([(0, .015, .92, .110), (0, .015, .81, .150)], k=.04, mat='white')
    w.ball((0, -.13, 1.27), (.075, .10, .085), k=.02, cut=True, mat='white'); w.box((0, .0, .70), (.4, .4, .115), rot(0, 0, 0), k=.01, cut=True, mat='shade'); w.box((.12, .0, .80), (.12, .4, .10), rot(0, -38, 0), k=.01, cut=True, mat='shade', mirror=True)
    w.chain([(.10, -.09, 1.20, .018), (.03, -.115, 1.05, .022), (-.05, -.10, .92, .016)], k=.02, mat='white'); w.chain([(.10, -.09, 1.12, .012), (.0, -.12, 1.0, .016)], k=.02, mat='white', mirror=True)
    h = Part('head', voxel=.0062, tris=900, bone='head'); H.head(h, ears=.12)
    r = Part('hair', voxel=.0088, tris=2800); r.bones = ['head', 'hair1', 'hair2']; H.hair(r, back=.66, side=.86, fringe=1.565, n=7, flare=.06)
    o = Part('water', voxel=.0085, tris=2800, bone='orbit', only=True)
    for s, z0, z1, R in ((0, .34, .80, .40), (190, .62, 1.18, .46)):
        t = np.linspace(0, 1, 34); a = np.radians(s + 330 * t); w_ = np.sin(np.pi * t) ** .7
        for d in (0,): o.chain([(R * (1 + .10 * np.sin(5 * q)) * np.cos(q), .02 + R * .92 * np.sin(q), z0 + (z1 - z0) * u + d, max(.026 * k, .003)) for q, u, k in zip(a, t, w_)], n=1, k=.012, mat='water')
    for a, z, R, q in ((40, .52, .54, .045), (130, .95, .52, .036), (215, .42, .50, .052), (300, .78, .56, .040), (340, 1.12, .50, .026), (170, .68, .60, .024), (80, 1.20, .46, .022), (255, 1.02, .56, .030)):
        a = np.radians(a); o.ball((R * np.cos(a), .02 + R * np.sin(a), z), (q, q, q), k=.002, mat='water')
    return [b, w, h, r, o]


def sheets():
    f = dict(top=None, scallop=.22, sag=.02, res=(6, 7), out='fout', inn='finn', facing=(0, -.3, 1), bone='tail4', name='fluke')
    return [dict(a=[(.0, .36, .065), (.16, .42, .11), (.34, .58, .20)], b=[(.0, .36, .065), (.06, .52, .06), (.10, .74, .07)], **f)]


def displace(part, P, N): return np.zeros(len(P))


def cells(P, noise):
    """水面のような網目"""
    q = P * [9, 9, 7] + .8 * np.c_[noise(P * 6), noise(P * 6 + 9), noise(P * 6 + 17)]
    return np.minimum(np.abs(np.sin(q[:, 0] * 1.6 + q[:, 2] * 2.6 + q[:, 1])), np.abs(np.sin(-q[:, 0] * 1.6 + q[:, 2] * 2.6 - q[:, 1] * .8)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'body':
        t = ss(.88, .80, z + .10 * x) * (x < .25); C = mix(C, col['tail'], t); C = mix(C, col['deep'], (.65 * ss(.55, .15, z) + .35 * ss(.4, .8, noise(P * 5))) * t)
        c = cells(P, noise); C = mix(C, col['line'], .85 * ss(.13, .05, c) * t); C = mix(C, col['white'], .6 * ss(.14, .05, c) * ss(.22, .28, x) * ss(1.1, 1.0, z)); C = mix(C, col['tail'], .55 * ss(.80, .70, z) * (x > .3))
    elif part == 'wrap': C = mix(C, col['shade'], .5 * ss(.45, .8, noise(P * [10, 10, 4])) + .4 * ss(.95, .84, z))
    elif part == 'head': C = H.face(P, C, (52, 92, 214), (10, 22, 104), (14, 36, 120), mix, h=.056, blush=(150, 170, 250), mouth=(40, 80, 170)); C = mix(C, col['tail'], .5 * ss(.24, .32, x))
    elif part == 'hair': C = mix(C, col['haird'], .75 * ss(.42, .8, noise(P * [18, 18, 2.2]))); C = mix(C, col['line'], .45 * ss(.66, .82, noise(P * [22, 22, 2.6] + 5))); C = H.shine(P, C, mix, (150, 214, 255))
    elif part == 'water': C = mix(C, col['waterd'], .7 * ss(.1, -.7, N[:, 2]) + .4 * ss(.5, .8, noise(P * 14))); C = mix(C, np.ones(3), .8 * ss(.5, .9, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'head': .36, 'hair': .28, 'body': .22, 'water': .08, 'wrap': .6}[part]

    def f(q):
        if part == 'hair': return (*H.strands(q, noise), np.full(len(q), r))
        if part == 'body': return ss(.12, .03, cells(q, noise)) * .0022 * (q[:, 2] < .84), np.ones(len(q)), noise(q * 6), np.full(len(q), r)
        g = noise(q * [26, 26, 8]) * (part == 'wrap'); return g * .006, .8 + .2 * g if part == 'wrap' else np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['deep'], .6 * ss(.4, .0, v)); c = mix(c, col['line'], .7 * ss(.10, .03, np.abs(np.sin(u * np.pi * 5))) + .5 * ss(.8, 1, v))
    return c, lambda q: noise(q * 40) * .002, np.full(len(P), .25)
