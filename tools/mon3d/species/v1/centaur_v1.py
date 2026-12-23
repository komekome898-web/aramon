"""ケンタウロス(属性 centaur)。鳥の顔をした半人半馬の槍使い。"""
import numpy as np
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'centaur'
MOTION = 'centaur'
EXTRA = {'bound': 1.65}
PALETTE = {'skin': (28, 190, 176), 'dark': (4, 108, 118), 'light': (110, 232, 212), 'cream': (252, 242, 206), 'fur': (112, 76, 56), 'furd': (58, 38, 42), 'hoof': (36, 28, 34), 'hair': (32, 28, 40), 'eye': (24, 28, 96), 'white': (240, 250, 250), 'black': (14, 14, 26), 'gold': (222, 156, 84), 'goldd': (140, 84, 40), 'pole': (40, 36, 46)}
SHADE = (.34, .38, .42)
BONES = {
    'hips':  (None, (0, .50, .82), (0, .28, .84)), 'spine': ('hips', (0, .28, .84), (0, .06, .85)), 'chest': ('spine', (0, .06, .85), (0, -.18, .87)),
    'waist': ('chest', (0, -.17, .94), (0, -.18, 1.14)), 'bust': ('waist', (0, -.18, 1.14), (0, -.16, 1.44)), 'neck': ('bust', (0, -.16, 1.46), (0, -.19, 1.57)), 'head': ('neck', (0, -.20, 1.60), (0, -.18, 1.98)),
    'jaw':   ('head', (0, -.27, 1.60), (0, -.38, 1.55)),
    'thighL':  ('hips', (.145, .50, .78), (.160, .44, .46)), 'shinL': ('thighL', (.160, .44, .46), (.155, .58, .13)), 'footL': ('shinL', (.155, .58, .13), (.155, .53, .02)),
    'fthighL': ('chest', (.125, -.14, .76), (.135, -.14, .42)), 'fshinL': ('fthighL', (.135, -.14, .42), (.135, -.13, .12)), 'ffootL': ('fshinL', (.135, -.13, .12), (.135, -.17, .02)),
    'clavL': ('bust', (.12, -.15, 1.42), (.24, -.14, 1.42)), 'armL': ('clavL', (.27, -.14, 1.40), (.37, -.10, 1.13)), 'foreL': ('armL', (.37, -.10, 1.13), (.44, -.20, .89)), 'handL': ('foreL', (.44, -.20, .89), (.46, -.24, .79)), 'toolL': ('handL', (.465, -.255, .82), (.465, -.255, 1.8)),
    'tail1': ('hips', (0, .74, .92), (0, .88, .72)), 'tail2': ('tail1', (0, .88, .72), (0, .92, .46)), 'tail3': ('tail2', (0, .92, .46), (0, .90, .20)),
}
BONE_R = {'hips': .28, 'spine': .26, 'chest': .24, 'waist': .16, 'bust': .20, 'neck': .10, 'head': .2, 'jaw': .06, 'thigh': .15, 'shin': .09, 'foot': .08, 'fthigh': .12, 'fshin': .08, 'ffoot': .08, 'clav': .11, 'arm': .09, 'fore': .08, 'hand': .08, 'tool': .1, 'tail1': .12, 'tail2': .12, 'tail3': .12}
TEXEL = {'head': 1.6, 'eyes': 2, 'beak': 1.4, 'torso': 1.2, 'tail': .7, 'spear': .7}


def parts():
    b = Part('horse', voxel=.0105, tris=3000); b.bones = ['hips', 'spine', 'chest', 'thigh', 'shin', 'foot', 'fthigh', 'fshin', 'ffoot', 'waist']
    b.ball((0, .52, .84), (.235, .27, .225), k=.05, mat='fur'); b.ball((0, .20, .83), (.205, .34, .195), k=.10, mat='fur'); b.ball((0, -.13, .85), (.205, .20, .215), k=.09, mat='fur'); b.chain([(0, -.15, .92, .185), (0, -.17, 1.04, .150)], k=.06, mat='fur')
    b.ball((.135, .50, .72), (.125, .185, .215), rot(-8), k=.06, mat='fur', mirror=True); b.chain([(.150, .46, .62, .115), (.158, .43, .47, .078), (.158, .50, .32, .055), (.155, .575, .16, .046), (.155, .565, .08, .048)], k=.04, mat='fur', mirror=True); b.ball((.157, .445, .455), (.058, .070, .068), k=.03, mat='fur', mirror=True)
    b.ball((.115, -.17, .73), (.100, .125, .175), k=.05, mat='fur', mirror=True); b.chain([(.125, -.14, .64, .098), (.134, -.145, .44, .066), (.135, -.135, .28, .046), (.135, -.130, .14, .044), (.135, -.145, .08, .048)], k=.04, mat='fur', mirror=True); b.ball((.134, -.165, .425), (.052, .052, .062), k=.025, mat='fur', mirror=True)
    for x, y in ((.155, .545), (.135, -.160)): b.cone((x, y + .01, .085), (x, y - .012, .012), .052, .074, k=.008, mat='hoof', mirror=True); b.box((x, y, -.04), (.12, .12, .046), k=.004, cut=True, mat='hoof', mirror=True)
    t = Part('torso', voxel=.0085, tris=3000); t.bones = ['waist', 'bust', 'neck', 'head', 'clav', 'arm', 'fore', 'hand']
    t.chain([(0, -.16, .98, .140), (0, -.175, 1.10, .138), (0, -.165, 1.28, .165)], k=.05); t.ball((0, -.155, 1.33), (.205, .135, .150), k=.05); t.ball((.092, -.250, 1.355), (.104, .050, .070), rot(0, 8, -8), k=.03, mirror=True); t.ball((.12, -.04, 1.34), (.10, .055, .13), rot(0, 12, 0), k=.04, mirror=True); t.ball((.165, -.12, 1.24), (.055, .085, .14), rot(0, 12, 0), k=.05, mirror=True)
    for z, w in ((1.235, .052), (1.165, .052), (1.095, .048)): t.ball((.047, -.292 + (1.235 - z) * .06, z), (w, .026, .035), k=.018, mirror=True)
    t.cone((.04, -.13, 1.46), (.22, -.14, 1.43), .070, .062, k=.05, mirror=True); t.chain([(0, -.15, 1.42, .105), (0, -.18, 1.52, .082), (0, -.20, 1.60, .085)], k=.05)
    t.ball((.275, -.14, 1.395), (.098, .096, .100), k=.04, mirror=True); t.chain([(.285, -.14, 1.36, .072), (.335, -.115, 1.25, .070), (.372, -.10, 1.13, .050), (.398, -.135, 1.05, .060), (.430, -.185, .93, .038), (.440, -.205, .885, .034)], k=.02, mirror=True)
    t.ball((.452, -.225, .835), (.040, .046, .052), k=.02, mirror=True)
    for z in (.868, .845, .822, .800): t.chain([(.432, -.262, z, .015), (.462, -.286, z - .002, .016), (.494, -.268, z - .004, .015), (.494, -.238, z - .004, .012)], n=3, k=.006, mirror=True)
    for z, l in ((1.03, .16), (.97, .12)): t.chain([(.42, -.10, z, .030), (.47, -.03, z + .035, .022), (.51, .03 + l * .3, z + .10, .002)], n=4, k=.012, mat='dark', mirror=True)       # 前腕のひれ
    h = Part('head', voxel=.0062, tris=1300, bone='head')
    h.ball((0, -.205, 1.655), (.128, .125, .105), k=.02); h.cone((0, -.195, 1.70), (0, -.165, 1.985), .108, .004, k=.05); h.ball((.095, -.18, 1.640), (.055, .070, .060), k=.03, mirror=True); h.cone((.12, -.16, 1.66), (.178, -.11, 1.655), .040, .004, k=.02, mat='dark', mirror=True)
    h.chain([(0, -.315, 1.725, .020), (0, -.265, 1.82, .022), (0, -.195, 1.95, .008)], k=.02); h.chain([(.020, -.322, 1.690, .012), (.070, -.300, 1.718, .020), (.122, -.235, 1.755, .012)], k=.014, mirror=True); h.ball((.066, -.300, 1.675), (.038, .030, .026), rot(0, -14, 24), k=.008, cut=True, mat='black', mirror=True)
    h.chain([(0, -.105, 1.60, .05), (0, -.06, 1.72, .045), (0, -.10, 1.87, .02)], k=.04, mat='dark')
    k = Part('beak', voxel=.0055, tris=420, bone='head'); k.chain([(0, -.265, 1.655, .062), (0, -.335, 1.640, .046), (0, -.385, 1.600, .026), (0, -.398, 1.560, .004)], k=.012, mat='cream'); k.ball((.022, -.348, 1.658), (.009, .012, .007), k=.004, cut=True, mat='furd', mirror=True)
    j = Part('lower', voxel=.0055, tris=160, bone='jaw'); j.chain([(0, -.255, 1.592, .046), (0, -.320, 1.578, .032), (0, -.358, 1.572, .008)], k=.01, mat='cream')
    e = Part('eyes', voxel=.0042, tris=160, bone='head'); e.ball((.066, -.280, 1.673), (.035, .032, .024), rot(0, -14, 24), k=.001, mat='white', mirror=True)
    q = Part('tail', voxel=.0095, tris=520); q.bones = ['tail1', 'tail2', 'tail3']
    for x, y, r in ((.0, .0, .06), (.035, .015, .045), (.025, -.03, .045)): q.chain([(x * .3, .70 + y * .3, .93, r * .7), (x * .8, .83 + y, .84, r), (x * 1.3, .90 + y, .62, r * 1.25), (x * 1.6, .93 + y, .38, r * 1.0), (x * 1.0, .90 + y * 2, .16, .004)], k=.012, mat='hair', mirror=x > 0)
    s = Part('spear', voxel=.0068, tris=620, bone='tool', only='R')
    s.cone((.465, -.255, .06), (.465, -.255, 1.70), .0155, .0155, k=.002, mat='pole'); s.cone((.465, -.255, .10), (.465, -.255, .0), .022, .002, k=.004, mat='gold'); s.chain([(.465, -.255, 1.62, .022), (.465, -.255, 1.68, .034), (.465, -.255, 1.74, .024)], n=3, k=.006, mat='gold')
    ln = np.array([(-.255, 1.74, .034), (-.270, 1.84, .050), (-.275, 1.95, .044), (-.262, 2.06, .026), (-.235, 2.17, .002)]); v = np.array([np.interp(np.linspace(0, 4, 18), range(5), ln[:, i]) for i in range(3)]).T
    for y, z, w in v: s.ball((.465, y, z), (max(w * .28, .004), max(w, .005), .030), k=.012, mat='gold')
    s.chain([(.465, -.235, 1.76, .016), (.465, -.190, 1.80, .014), (.465, -.165, 1.88, .002)], k=.006, mat='gold')
    return [b, t, h, k, j, e, q, s]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'horse':
        h = z < .07; C = mix(C, col['furd'], (.75 * ss(.40, .16, z) + .4 * ss(.45, .8, noise(P * [6, 6, 9])) + .35 * ss(.1, .8, -N[:, 2])) * ~h); C = mix(C, np.array([156, 112, 84]) / 255, .4 * ss(.3, .9, N[:, 2]) * ~h)
        C = mix(C, col['skin'], ss(1.02, 1.04, z) * ss(-.02, -.06, y))
    elif part == 'torso':
        C = mix(C, col['fur'], ss(1.035, 1.012, z - .35 * np.maximum(0, .1 - x) * (y < -.2)) * (x < .25))
        w = np.interp(z, [1.0, 1.10, 1.20, 1.30, 1.38, 1.43], [.015, .085, .110, .150, .175, .06]); C = mix(C, col['cream'], ss(w + .008, w - .008, x) * ss(-.19, -.215, y) * ss(1.44, 1.425, z) * ss(1.0, 1.02, z))
        C = mix(C, col['cream'], .9 * ss(.62, .68, noise(np.c_[x * 5, y * 4, z * 9 + x * 6])) * (x > .29) * ss(-.12, -.18, y - .3 * (z - 1.1) * 0)); C = mix(C, col['dark'], (.55 * ss(-.1, .8, N[:, 1]) * ss(.45, .7, noise(P * 7)) + .3 * ss(.2, .9, -N[:, 2])) * (C[:, 0] < .5)); C = mix(C, col['light'], .4 * ss(.3, .95, N[:, 2]) * (C[:, 0] < .5))
    elif part == 'head':
        C = mix(C, col['dark'], (.7 * ss(.0, .7, N[:, 1]) + .3 * ss(.05, .13, x)) * (C[:, 0] < .5)); C = mix(C, col['light'], .5 * ss(.030, .008, x) * ss(-.15, -.24, y) * ss(1.70, 1.76, z)); C = mix(C, col['cream'], ss(1.612, 1.598, z) * ss(-.20, -.24, y) * (x < .07))
    elif part == 'eyes':
        d = np.hypot(x - .060, (z - 1.672)); C = mix(C, col['eye'], ss(.0235, .021, d)); C = mix(C, col['black'], ss(.012, .010, d)); C = mix(C, np.ones(3), ss(.006, .004, np.hypot(x - .053, z - 1.681)))
    elif part == 'tail': C = mix(C, np.array([84, 76, 100]) / 255, .6 * ss(.5, .8, noise(P * [40, 40, 4])))
    elif part == 'spear': C = mix(C, col['goldd'], .6 * ss(.4, .8, noise(P * [30, 9, 9])) * (C[:, 0] > .5)); C = mix(C, np.array([250, 214, 150]) / 255, .6 * ss(.012, .004, np.abs(x - .465)) * (z > 1.76))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .08))
    r = {'spear': .30, 'beak': .32, 'lower': .32, 'horse': .62, 'tail': .5}.get(part, .42)

    def f(q):
        if part in ('horse', 'tail'): g = noise(q * [70, 70, 16]); return g * .0030, .75 + .25 * g, .5 * g + .5 * noise(q * 6), np.full(len(q), r)
        g = noise(q * [70, 70, 26]) if part in ('torso', 'head') else noise(q * 40) * .3; return g * .0018 + noise(q * 12) * .002, .85 + .15 * g, .5 * g + .5 * noise(q * 9), np.full(len(q), r)
    return f
