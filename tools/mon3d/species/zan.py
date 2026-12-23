"""ザン(属性 zan)。甲冑のような外殻と、大鎌の腕を持つ虫の忍び。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'zan'
MOTION = 'biped'
PALETTE = {'skin': (98, 102, 140), 'dark': (42, 44, 64), 'light': (150, 158, 196), 'steel': (206, 224, 244), 'joint': (26, 26, 34), 'eye': (255, 74, 40), 'black': (12, 10, 14)}
SHADE = (.36, .36, .46)
BONES = {
    'hips':   (None, (0, .02, .98), (0, .02, 1.06)), 'spine': ('hips', (0, .02, 1.06), (0, .02, 1.20)), 'chest': ('spine', (0, .02, 1.20), (0, .02, 1.52)), 'neck': ('chest', (0, .0, 1.54), (0, -.03, 1.60)),
    'head':   ('neck', (0, -.03, 1.60), (0, -.08, 1.86)), 'thighL': ('hips', (.13, .02, .95), (.165, -.04, .54)), 'shinL': ('thighL', (.165, -.04, .54), (.165, .04, .11)), 'footL': ('shinL', (.165, .04, .11), (.175, -.17, .04)),
    'clavL':  ('chest', (.22, .04, 1.50), (.40, .06, 1.62)), 'armL': ('clavL', (.42, .06, 1.62), (.66, .06, 1.34)), 'foreL': ('armL', (.66, .06, 1.34), (.86, -.02, .82)), 'handL': ('foreL', (.86, -.02, .82), (.70, -.10, .24)),
}
BONE_R = {'hips': .16, 'spine': .15, 'chest': .24, 'neck': .10, 'head': .22, 'thigh': .13, 'shin': .10, 'foot': .10, 'clav': .10, 'arm': .08, 'fore': .14, 'hand': .14}
TEXEL = {'head': 1.6, 'eyes': 1.6, 'blade': 1.0, 'joint': .5}


def parts():
    j = Part('joint', voxel=.0095, tris=700); j.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore']
    j.chain([(0, .02, .96, .12), (0, .02, 1.14, .115), (0, .02, 1.36, .15), (0, -.01, 1.58, .085), (0, -.04, 1.66, .08)], k=.02, mat='joint')
    j.chain([(.10, .02, .95, .09), (.165, -.035, .55, .068), (.165, .035, .13, .052)], k=.02, mat='joint', mirror=True)
    j.chain([(.20, .04, 1.50, .07), (.41, .06, 1.63, .056), (.655, .06, 1.35, .050), (.70, .045, 1.22, .05)], k=.02, mat='joint', mirror=True); j.ball((.655, .06, 1.35), (.068,) * 3, k=.01, mat='joint', mirror=True)
    out = [j]
    c = Part('chest', voxel=.0085, tris=1200, bone='chest'); out.append(c)
    c.ball((0, .02, 1.36), (.315, .215, .185), k=.02); c.ball((.17, -.09, 1.38), (.175, .125, .125), rot(0, 14, -14), k=.02, mirror=True)
    c.chain([(0, -.20, 1.30, .05), (.16, -.19, 1.35, .045), (.30, -.10, 1.44, .03)], k=.018, mirror=True)
    c.chain([(0, .10, 1.545, .085), (.22, .09, 1.56, .080), (.42, .055, 1.60, .055), (.50, .03, 1.605, .010)], k=.03, mirror=True)       # 肩まで張り出す襟
    c.chain([(0, -.13, 1.50, .05), (.18, -.10, 1.53, .055), (.36, .0, 1.58, .04)], k=.03, mirror=True)
    b = Part('waist', voxel=.0080, tris=520, bone='spine'); out.append(b)
    b.ball((0, .0, 1.16), (.195, .150, .070), k=.02); b.ball((0, .01, 1.06), (.150, .125, .060), k=.012); b.ball((0, -.105, 1.12), (.075, .05, .085), k=.02)
    h = Part('hip', voxel=.0080, tris=420, bone='hips'); out.append(h)
    h.ball((0, .02, .955), (.185, .145, .080), k=.02); h.cone((0, -.10, .97), (0, -.09, .82), .085, .010, k=.03); h.cone((.15, -.02, .99), (.225, .0, .90), .07, .015, k=.03, mirror=True); h.cone((0, .13, .97), (0, .13, .82), .075, .012, k=.03)
    t = Part('thigh', voxel=.0080, tris=620, bone='thigh'); out.append(t)
    t.chain([(.125, .02, .92, .085), (.150, .0, .78, .130), (.165, -.02, .64, .100), (.167, -.03, .57, .070)], k=.03, mirror=True); t.cone((.21, -.02, .84), (.255, .02, .64), .055, .010, k=.03, mirror=True)
    s = Part('shin', voxel=.0075, tris=620, bone='shin'); out.append(s)
    s.chain([(.166, -.03, .50, .072), (.167, .0, .38, .088), (.166, .03, .24, .062), (.165, .035, .12, .058)], k=.02, mirror=True); s.cone((.166, -.075, .46), (.168, -.10, .59), .055, .012, k=.02, mirror=True); s.cone((.166, .09, .36), (.168, .17, .22), .04, .006, k=.02, mirror=True)
    f = Part('foot', voxel=.0060, tris=620, bone='foot'); out.append(f)
    f.ball((.168, .0, .075), (.066, .095, .055), k=.02, mirror=True)
    for dx, dy in ((-.075, -.16), (.0, -.20), (.075, -.16), (.02, .15)): f.chain([(.168 + dx * .4, .4 * dy, .075, .042), (.168 + dx * .8, dy * .8, .065, .032), (.168 + dx, dy, .030, .022)], n=3, k=.014, mirror=True); f.chain([(.168 + dx, dy, .038, .022), (.168 + dx * 1.2, dy * 1.22, .030, .014), (.168 + dx * 1.3, dy * 1.40, .006, .002)], n=3, k=.004, mat='steel', mirror=True)
    u = Part('upperarm', voxel=.0070, tris=360, bone='arm'); out.append(u)
    u.chain([(.435, .06, 1.61, .050), (.54, .062, 1.49, .058), (.630, .06, 1.385, .046)], k=.02, mirror=True)

    def blade(y, z): pass
    k = Part('blade', voxel=.0085, tris=1300); k.bones = ['fore', 'hand']; out.append(k)       # 鎌の腕: 平たい外殻を三日月に
    line = [(.665, .05, 1.27, .070), (.775, .03, 1.08, .120), (.830, .01, .86, .140), (.825, -.02, .64, .125), (.765, -.06, .44, .085), (.690, -.09, .28, .040), (.625, -.11, .15, .006)]
    for x, y, z, r in np.array([np.interp(np.linspace(0, 6, 25), range(7), [p[i] for p in line]) for i in range(4)]).T: k.ball((x, y, z), (max(r, .006), max(r * .42, .005), max(r * .9, .02)), rot(0, np.interp(z, [.15, .5, .9, 1.27], [28, 20, 0, -28]), 0), k=.03, mirror=True)
    k.chain([(.70, .045, 1.23, .03), (.88, .02, 1.0, .028), (.955, -.01, .78, .022), (.915, -.04, .55, .014), (.80, -.075, .34, .006)], k=.02, mirror=True)
    g = Part('talon', voxel=.0062, tris=520, bone='hand'); out.append(g)
    for a in ([(.735, -.02, .62, .034), (.665, -.06, .50, .030), (.590, -.09, .44, .004)], [(.750, -.05, .54, .034), (.690, -.09, .40, .030), (.625, -.12, .31, .004)], [(.72, -.075, .36, .040), (.665, -.10, .22, .032), (.605, -.125, .06, .003)]): g.chain(a, n=5, k=.01, mat='steel', mirror=True)
    e = Part('head', voxel=.0060, tris=1300, bone='head'); out.append(e)
    e.ball((0, -.03, 1.74), (.185, .175, .150), k=.03); e.cone((0, -.09, 1.72), (0, -.185, 1.535), .135, .030, k=.05); e.ball((.12, -.09, 1.715), (.095, .11, .085), rot(0, 30, 0), k=.03, mirror=True)
    e.chain([(.10, -.06, 1.80, .085), (.185, -.03, 1.90, .058), (.235, .0, 2.01, .030), (.262, .02, 2.10, .003)], k=.05, mirror=True)      # 角
    e.chain([(0, -.17, 1.78, .040), (0, -.205, 1.68, .034), (0, -.200, 1.57, .012)], k=.02); e.chain([(.02, -.19, 1.70, .022), (.10, -.175, 1.755, .026), (.20, -.09, 1.835, .020)], k=.014, mirror=True)
    e.ball((.105, -.175, 1.690), (.066, .034, .024), rot(0, -28, 26), k=.008, cut=True, mat='black', mirror=True)
    y = Part('eyes', voxel=.0040, tris=130, bone='head'); out.append(y); y.ball((.105, -.150, 1.690), (.054, .026, .0165), rot(0, -28, 26), k=.001, mat='eye', mirror=True)
    return out


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('joint', 'eyes', 'talon'): return mix(C, col['skin'], .6 * ss(.45, .7, z) * ss(.70, .76, x)) if part == 'talon' else C
    k = C[:, 2] > .3
    C = mix(C, col['dark'], (.55 * ss(.2, .9, N[:, 1]) + .45 * ss(.45, .8, noise(P * 5))) * k); C = mix(C, col['light'], (.55 * ss(.35, .95, N[:, 2]) + .25 * ss(.3, .9, -N[:, 1])) * k)
    if part == 'chest': C = mix(C, col['steel'], .8 * ss(.72, .84, noise(np.c_[P[:, 0] * 4 + P[:, 2] * 5, P[:, 2] * 22 - P[:, 0] * 9, P[:, 1] * 3])) * ss(-.08, -.14, y))
    if part == 'blade': C = mix(C, col['steel'], .85 * ss(.45, .18, z) + .5 * ss(.035, .008, np.abs(x - np.interp(z, [.34, .55, .78, 1.0, 1.23], [.80, .915, .955, .88, .70]) - .012)))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'eyes': .1, 'joint': .7, 'talon': .18}.get(part, .30)

    def f(q):
        s = noise(q * [14, 14, 90]); sc = ss(.80, .88, noise(q * [70, 70, 11] + 5)); return s * .0014 + noise(q * 75) * .0008 - sc * .0022, 1 - .35 * sc, .5 * s + .5 * noise(q * 18), np.full(len(q), r) + .22 * s * (part not in ('eyes',))
    return f
