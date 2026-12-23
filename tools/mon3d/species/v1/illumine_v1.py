"""イルミネ(属性 illumine)。きのこの笠のようなベールと、内側が光るドレスの闇の精。"""
import numpy as np
import human as H
from sculpt import Part, rot, smoothstep as ss

NAME = 'illumine'
MOTION = 'biped'
EXTRA = {'glow': .34}
PALETTE = {'skin': (40, 24, 56), 'dark': (22, 12, 34), 'plum': (84, 48, 104), 'edge': (240, 108, 232), 'inner': (146, 70, 232), 'innerb': (70, 62, 200), 'pink': (252, 128, 206), 'coral': (252, 154, 152), 'cream': (255, 240, 196), 'eye': (255, 154, 220), 'gold': (250, 224, 150)}
SHADE = (.40, .28, .52)
BONES = {**H.BONES, 'skirtL': ('hips', (.10, .02, .92), (.42, .04, .52)),
         'ear1L': ('head', (.13, .02, 1.80), (.17, .02, 1.92)), 'ear2L': ('ear1L', (.17, .02, 1.92), (.20, .02, 2.04)),
         'hair1L': ('head', (.34, .02, 1.46), (.44, .05, 1.10)), 'hair2L': ('hair1L', (.44, .05, 1.10), (.50, .05, .62))}
BONE_R = {**H.BONE_R, 'skirt': .22, 'hips': .2}
TEXEL = {'head': 1.3, 'eyes': 1.4, 'body': .7, 'hood': 1.1, 'dress': 1.1}


def bell(p, z0, r0, z1, r1, waves, amp, th=.028, y0=.02, seed=0, sq=.92, droop=.05, fold=.030):
    """すそが波打つ釣り鐘形の布。外は黒、内は光る色"""
    line = [(0, y0, z0, r0), (0, y0, z0 * .72 + z1 * .28, r0 * .62 + r1 * .38), (0, y0, z0 * .35 + z1 * .65, r0 * .24 + r1 * .76), (0, y0, z1, r1)]
    p.chain(line, n=6, k=.02)
    for i in range(waves):
        a = np.pi * (i + .5) / waves - np.pi / 2; c, s = np.cos(a), np.sin(a)
        p.chain([(r0 * .85 * c, y0 + r0 * .85 * s, z0 - .01, fold * .5), ((r0 + r1) * .56 * c, y0 + (r0 + r1) * .56 * s, z0 * .45 + z1 * .55, fold), (r1 * .98 * c, y0 + r1 * .98 * s, z1 - droop, fold * 1.7)], n=5, k=.055, mirror=True)
    p.chain([(0, y0, q[2] - th * 1.1, max(q[3] - th, .01)) for q in line] + [(0, y0, z1 - .14, r1 + .012)], n=6, k=.008, cut=True, mat='inner')
    for i in range(waves):
        a = np.pi * (i + 1) / waves - np.pi / 2; c, s = np.cos(a), np.sin(a)
        if i < waves - 1: p.ball((r1 * 1.02 * c, y0 + r1 * 1.02 * s, z1 - .02), (amp, amp, .045), k=.03, cut=True, mat='edge', mirror=True)


def parts():
    b = Part('body', voxel=.0076, tris=1900); b.bones = H.BODY; H.body(b, w=.85)
    h = Part('head', voxel=.0070, tris=520, bone='head'); h.ball((0, -.01, 1.555), (.165, .165, .175), k=.02); h.ball((0, -.05, 1.46), (.105, .10, .085), k=.07)
    e = Part('eyes', voxel=.0050, tris=220, bone='head'); e.ball((.074, -.150, 1.520), (.040, .024, .046), rot(0, 14, 24), k=.001, mat='eye', mirror=True)
    t = Part('hood', voxel=.0100, tris=2700, bone='head')
    t.ball((0, .02, 1.640), (.260, .250, .185), k=.02); bell(t, 1.70, .22, 1.50, .385, 7, .055, droop=.02, fold=.026)
    t.box((0, -.30, 1.50), (.165, .24, .155), round=.09, k=.02, cut=True, mat='inner')
    v = Part('veil', voxel=.0100, tris=1900); v.bones = ['head', 'hair1']; bell(v, 1.50, .24, 1.215, .415, 8, .055, droop=.05, fold=.030); v.cone((0, -.24, 1.62), (0, -.50, 1.08), .20, .32, k=.02, cut=True, mat='edge')
    d = Part('dress', voxel=.0105, tris=3000); d.bones = ['hips', 'spine', 'skirt', 'thigh']; bell(d, 1.00, .095, .56, .47, 7, .065, th=.030, droop=.06, fold=.036); d.chain([(0, .015, .98, .100), (0, .012, 1.08, .112)], k=.03)
    d.ball((.095, -.205, .885), (.030, .016, .020), rot(0, 14, 0), k=.003, mat='eye', mirror=True)
    s = Part('sleeve', voxel=.0085, tris=900, bone='fore'); s.chain([(.315, .025, .99, .036), (.352, .0, .915, .058), (.398, -.035, .81, .115)], k=.01, mirror=True); s.chain([(.335, .010, .95, .02), (.365, -.01, .885, .044), (.408, -.045, .785, .106)], k=.008, cut=True, mat='inner', mirror=True)
    q = Part('ears', voxel=.0070, tris=420); q.bones = ['ear1', 'ear2']; q.chain([(.125, .02, 1.775, .044), (.160, .02, 1.88, .054), (.190, .02, 1.97, .034), (.208, .02, 2.06, .003)], k=.01, mat='cream', mirror=True)
    for i in range(5):
        a = np.radians(i * 72); q.ball((.128 + .040 * np.cos(a), -.028, 1.785 + .026 * np.sin(a)), (.020, .018, .020), k=.004, mat='pink', mirror=True)
    r = Part('ribbon', voxel=.0072, tris=1300); r.bones = ['hair1', 'hair2']
    for dx, dy, k in ((0, 0, 1), (.03, .02, .8)): r.chain([(.345 + dx, .02 + dy, 1.46, .020), (.385 + dx, .03 + dy, 1.34, .030), (.340 + dx, .05 + dy, 1.20, .034), (.420 + dx, .06 + dy, 1.06, .036), (.375 + dx, .05 + dy, .92, .032), (.460 + dx, .04 + dy, .78, .030), (.430 + dx, .05 + dy, .66, .022), (.520 + dx * k, .06 + dy, .575, .003)], n=8, k=.014, mat='pink', mirror=True)
    g = Part('curl', voxel=.0052, tris=360, bone='head', only=True)
    g.chain([(.120, -.310, 1.62, .003), (.130, -.306, 1.68, .008), (.085, -.292, 1.745, .009), (.02, -.285, 1.76, .008), (-.02, -.30, 1.725, .008), (-.02, -.302, 1.70, .004)], n=7, k=.004, mat='gold')
    return [b, h, e, t, v, d, s, q, r, g]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('hood', 'veil', 'dress', 'sleeve'):
        inn = ss(.30, .55, C[:, 2]) * ss(.36, .30, C[:, 1]); out = 1 - inn
        C = mix(C, col['plum'], (.55 * ss(.5, .85, noise(P * [14, 14, 3])) + .25 * ss(.3, .9, N[:, 2])) * out)
        zr = {'hood': (1.45, 1.62), 'veil': (1.15, 1.42), 'dress': (.48, .86), 'sleeve': (.78, .95)}[part]; t = (z - zr[0]) / (zr[1] - zr[0])
        c = mix(np.tile(col['edge'], (len(P), 1)), col['inner'], ss(.0, .30, t + .25 * noise(P * 6))); c = mix(c, col['innerb'], .8 * ss(.42, .75, noise(P * 7 + 3)) * ss(.2, .4, t)); c = mix(c, col['dark'], .8 * ss(.75, 1.3, t)); c = mix(c, np.ones(3), .9 * ss(.90, .94, noise(P * 60)))
        C = C + (c - C) * inn[:, None]
    elif part == 'eyes': C = mix(C, np.array([255, 214, 240]) / 255, .8 * ss(1.52, 1.55, z))
    elif part == 'ears': C = mix(C, col['coral'], ss(1.92, 1.82, z) * (C[:, 1] > .7)); C = mix(C, col['pink'], .9 * ss(1.84, 1.78, z) * (C[:, 1] > .5))
    elif part == 'ribbon': C = mix(C, col['coral'], ss(1.16, .95, z)); C = mix(C, col['cream'], ss(.92, .72, z)); C = C * (.88 + .2 * noise(P * [30, 30, 6]))[:, None]
    elif part == 'body': C = mix(C, col['plum'], .35 * ss(.3, .9, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        g = noise(q * [26, 26, 4]) if part in ('hood', 'veil', 'dress', 'sleeve') else noise(q * 20) * .2
        return g * .007, .78 + .22 * g, .5 + 0 * g, np.full(len(q), .42 if part not in ('eyes',) else .1)
    return f
