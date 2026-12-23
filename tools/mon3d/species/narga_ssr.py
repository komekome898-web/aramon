"""重装機ナガバスター(ナーガのSSR)。白・緑・紫の虫型の機械。両腕が箱形の砲、後ろの白い殻にも緑の砲を背負う。"""
import numpy as np
import human as H
from sculpt import Part, rot, smoothstep as ss
from narga_v1 import MOTION, BONES as NB, BONE_R as NR

NAME = 'narga_ssr'
CRISP = True
EXTRA = {'glow': .40, 'dim': .70, 'bound': 1.9}
PALETTE = {'skin': (244, 246, 255), 'white': (244, 246, 255), 'shade': (176, 184, 216), 'green': (126, 206, 34), 'greend': (54, 126, 20), 'greenl': (206, 246, 110), 'purple': (116, 44, 176), 'purpled': (62, 18, 108), 'purplel': (180, 112, 230), 'orange': (250, 136, 24), 'oranged': (176, 74, 8), 'dark': (44, 34, 56), 'stem': (62, 40, 44), 'red': (230, 40, 44), 'visor': (255, 176, 40), 'steel': (150, 150, 166), 'lout': (126, 206, 34), 'linn': (126, 206, 34)}
SHADE = (.60, .56, .72)
BONES = {**NB, 'ear1L': ('head', (.06, -.02, 1.76), (.22, .10, 2.14))}
BONES.update({'tail1': ('hips', (0, .16, .44), (0, .40, .36)), 'tail2': ('tail1', (0, .40, .36), (0, .66, .34)), 'tail3': ('tail2', (0, .66, .34), (0, .90, .30)), 'tail4': ('tail3', (0, .90, .30), (0, 1.0, .28)), 'tail5': ('tail4', (0, 1.0, .28), (0, 1.1, .26)), 'tail6': ('tail5', (0, 1.1, .26), (0, 1.2, .24))})
BONE_R = NR
HEAD = ((0, -.02, 1.80), 1.30); BONE_XF = {'head': HEAD, 'ear1L': HEAD}
TEXEL = {'head': 2.0, 'gunL': 1.4, 'gunR': 1.4, 'chest': 1.6}


def slit(p, a, d, r, l, mat, **kw):
    """先に白い丸のふたが付いた緑の筒"""
    a, d = np.array(a, float), np.array(d, float); d /= np.linalg.norm(d); p.cone(a, a + d * l, r, r, k=.004, mat=mat, **kw); p.ball(a + d * (l + r * .42), (r * .80,) * 3, k=.001, mat='white', **kw); s = np.cross(d, [0, 0, 1]); s /= np.linalg.norm(s); u = np.cross(s, d); c = a + d * (l + r * 1.18); p.cone(c - u * r * .42, c + u * r * .42, r * .14, r * .14, k=.001, mat='dark', **kw)


def parts():
    b = Part('body', voxel=.0098, tris=2300); b.soft = .002; b.bones = ['hips', 'spine', 'tail1']; b.ball((0, -.02, .56), (.265, .250, .40), k=.02, mat='purple'); b.ball((0, .02, .26), (.300, .27, .20), k=.04, mat='purple'); b.ball((0, .36, .28), (.25, .34, .20), k=.05, mat='purple'); b.chain([(0, .0, .90, .060), (0, .0, 1.06, .060)], k=.006, mat='stem')
    s = Part('shell', voxel=.0105, tris=1500); s.soft = .002; s.bones = ['tail1', 'tail2', 'tail3']; s.ball((0, .56, .34), (.38, .42, .31), k=.02, mat='white'); s.ball((0, .60, .22), (.33, .44, .26), k=.006, cut=True, mat='purpled'); s.box((0, .0, .3), (1, .19, 1), k=.02, cut=True, mat='purple'); s.box((0, .6, .0), (1, 1, .10), k=.01, cut=True, mat='purpled'); s.ball((0, .54, .24), (.27, .36, .22), k=.02, mat='purple')
    for x, y, z, rz in ((.095, .36, .74, 12),): s.block((x, y, z), (.045, .070, .190), rot(28, 10, rz), taper=(.55, .45), chip=.15, k=.004, mat='green', mirror=True)                    # 背の緑の板
    for i, (x, y, z) in enumerate(((.27, .80, .30), (.34, .74, .235), (.40, .67, .165))): slit(s, (x, y, z), (.65, .55, -.10), .060, .24, 'green', mirror=True)
    l = Part('legs', voxel=.0095, tris=1300, bone='hips'); l.soft = .002; l.ball((.330, -.06, .235), (.150, .20, .215), rot(0, 14, 0), k=.02, mat='white', mirror=True); l.ball((.355, -.06, .100), (.135, .175, .17), k=.006, cut=True, mat='purpled', mirror=True); l.box((.34, -.06, .02), (.3, .3, .065), k=.006, cut=True, mat='purpled', mirror=True)
    for dx, dy in ((-.055, -.10), (.055, -.09), (.0, .06)): l.cone((.355 + dx, -.06 + dy, .20), (.360 + dx, -.06 + dy, .0), .050, .054, k=.004, mat='purple', mirror=True)
    for x, y, z, ry, rz in ((.215, -.175, .770, 34, -20), (.240, -.205, .455, -30, -20)): l.block((x, y, z), (.095, .090, .125), rot(8, ry, rz), taper=(.9, .8), chip=.12, seed=2, k=.004, mat='green', mirror=True)          # 腹を囲む緑の腕
    for x, z in ((.130, .655), (.165, .625), (.140, .535)): l.cone((x, -.255, z), (x - .035, -.305, z), .026, .024, k=.003, mat='stem', mirror=True)
    c = Part('chest', voxel=.0080, tris=1100, bone='chest'); c.soft = .0015; c.block((0, -.02, 1.185), (.140, .125, .125), taper=(1.12, 1.05), chip=.14, k=.004, mat='green'); c.block((0, -.125, 1.205), (.080, .045, .080), taper=(1.2, 1), chip=.2, seed=5, k=.004, mat='green')
    for i, n in enumerate((3, 4, 3)):
        for j in range(n): x = (j - (n - 1) / 2) * .032; x >= 0 and c.ball((x, -.172, 1.240 - i * .030), (.013, .010, .013), k=.001, mat='white', mirror=x > 0)
    c.ball((.265, .0, 1.240), (.098, .098, .098), k=.004, mat='orange', mirror=True); c.cone((.265, -.085, 1.24), (.265, -.106, 1.24), .046, .046, k=.002, mat='white', mirror=True); c.cone((.240, -.112, 1.225), (.290, -.112, 1.255), .007, .007, k=.001, mat='dark', mirror=True); c.cone((.12, .0, 1.22), (.20, .0, 1.23), .045, .045, k=.003, mat='stem', mirror=True); c.chain([(0, -.01, 1.29, .048), (0, -.02, 1.42, .044)], k=.004, mat='stem')
    a = Part('arms', voxel=.0085, tris=700); a.soft = .002; a.bones = ['arm', 'fore']; a.chain([(.335, .0, 1.215, .040), (.46, .02, 1.16, .046)], k=.004, mat='purple', mirror=True); a.ball((.475, .02, 1.15), (.062, .062, .062), k=.004, mat='purple', mirror=True); a.chain([(.475, .02, 1.15, .044), (.60, -.04, 1.08, .050)], k=.004, mat='purple', mirror=True)
    out = [b, s, l, c, a]
    for nm, only in (('gunL', True), ('gunR', 'R')):
        g = Part(nm, voxel=.0080, tris=1100, bone='fore', only=only); g.soft = .0015; R = rot(0, 12, -28); o = np.array([.76, -.16, 1.04]); at = lambda x, y, z: o + R @ np.array([x, y, z]); X = R @ [1., 0, 0]
        g.box(o, (.205, .098, .105), R, round=.022, k=.003, mat='white')
        if only is True:
            [g.cone(at(-.150 + i * .062, 0, .085), at(-.150 + i * .062, 0, .165), .030, .030, k=.002, mat='dark') for i in range(6)]
            for y, z in ((-.038, .038), (.038, .038), (0, -.032)): g.cone(at(.19, y, z), at(.222, y, z), .029, .029, k=.002, mat='red')
        else:
            g.box(at(.0, 0, .115), (.120, .062, .024), R, round=.008, k=.002, mat='dark'); g.box(at(.205, 0, 0), (.010, .075, .080), R, round=.006, k=.002, mat='dark')
            for y in (-.034, .034):
                for z in (-.045, .0, .045): g.cone(at(.205, y, z), at(.226, y, z), .020, .020, k=.001, mat='red')
        out.append(g)
    h = Part('head', voxel=.0066, tris=1500, bone='head'); h.soft = .0015; h.ball((0, -.02, 1.590), (.178, .172, .190), k=.01, mat='white'); h.box((0, -.02, 1.36), (.4, .4, .100), k=.012, cut=True, mat='shade'); h.block((.125, -.095, 1.520), (.060, .085, .082), rot(0, 8, 16), taper=(.8, 1), chip=.15, k=.008, mat='white', mirror=True)
    h.chain([(0, -.200, 1.552, .024), (.055, -.180, 1.566, .022), (.100, -.140, 1.592, .008)], n=4, k=.004, cut=True, mat='dark', mirror=True); h.block((0, -.135, 1.455), (.066, .055, .060), rot(12), taper=(.55, .7), chip=.2, seed=3, k=.006, mat='white'); h.cone((0, -.160, 1.60), (0, -.195, 1.74), .024, .010, k=.006, mat='white'); h.box((0, -.196, 1.650), (.012, .010, .040), rot(-12), round=.002, k=.002, mat='visor'); h.cone((0, -.16, 1.735), (0, -.185, 1.745), .024, .024, k=.002, mat='steel')
    slit(h, (.085, -.02, 1.72), (.72, -.45, .48), .054, .165, 'green', mirror=True)
    v = Part('visor', voxel=.0050, tris=130, bone='head'); v.chain([(0, -.176, 1.550, .017), (.050, -.160, 1.564, .016), (.092, -.128, 1.588, .006)], n=4, k=.003, mat='visor', mirror=True)
    n = Part('antenna', voxel=.0066, tris=420, bone='ear1'); n.chain([(.045, -.03, 1.75, .014), (.060, .0, 1.90, .013), (.12, .05, 2.06, .010), (.23, .10, 2.20, .002)], n=6, k=.004, mat='stem', mirror=True)
    w = Part('wings', voxel=.0076, tris=620, bone='chest'); w.soft = .0015; w.chain([(.22, .12, 1.28, .020), (.33, .14, 1.36, .018)], k=.004, mat='stem', mirror=True)
    for f in np.linspace(0, 1, 44): q = .5 - .5 * np.cos(np.pi * min(f * 1.35, 1)) if f < .74 else 1; r = np.interp(f, [0, .35, .75, 1], [.050, .135, .100, .003]); p = np.array([.33 + .36 * f, .15 + .02 * f, 1.34 + .44 * f]); w.ball(p, (max(r, .003), max(.022 * (1 - f * .6), .003), .030), rot(0, 40, 0), k=.010, mat='green', mirror=True)
    for q in (h, v, n): q.xf = HEAD
    return out + [h, v, n, w]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; is_ = lambda n, t=.16: np.linalg.norm(C - col[n], axis=1) < t; w, g, p, o = is_('white'), is_('green'), is_('purple'), is_('orange'); up, dn = ss(.35, .9, N[:, 2]), ss(.0, -.7, N[:, 2])
    C = mix(C, col['shade'], .8 * dn * w + .55 * ss(.55, .9, np.abs(N[:, 0])) * w * (part != 'head')); C = mix(C, col['greenl'], .75 * up * g); C = mix(C, col['greend'], .75 * dn * g + .30 * ss(.4, .9, np.abs(N[:, 0])) * g); C = mix(C, col['purplel'], .65 * ss(.3, .9, N[:, 2] - N[:, 1] * .5) * p); C = mix(C, col['purpled'], .75 * dn * p); C = mix(C, k((255, 206, 120)), .7 * up * o); C = mix(C, col['oranged'], .7 * dn * o)
    if part == 'body': C = mix(C, col['purpled'], .9 * ss(.0045, .0025, np.minimum(np.abs(x - .0), np.abs(np.abs(z - .60) - .16))) * (z > .35) * (y < 0) * p)
    if part in ('gunL', 'gunR'):
        R = rot(0, 12, -28); q = (np.c_[x, y, z] - [.76, -.16, 1.04]) @ R; f = (np.abs(q[:, 1]) > .085) & w; b = (np.abs(q[:, 0] + .02) < .115) & (np.abs(q[:, 2] + .012) < .056); C = np.where((f & b)[:, None], np.where((((q[:, 0] + q[:, 2]) / .062) % 1 < .5)[:, None], col['red'], col['white']), C); C = mix(C, k((120, 126, 156)), .8 * ss(.004, .002, np.abs(np.maximum(np.abs(q[:, 0] + .02) - .115, np.abs(q[:, 2] + .012) - .056))) * f)
    if part == 'shell': C = mix(C, k((130, 138, 176)), .8 * ss(.005, .003, np.minimum(np.abs(x - .0), np.abs(((y - .3) / .17) % 1 - .5) * .17)) * w * (z > .40))
    if part == 'head': C = mix(C, k((130, 138, 176)), .85 * ss(.0030, .0016, np.abs(z - 1.655 + .8 * x)) * w * (y < 0) * (x < .14))
    if part == 'visor': C = mix(C, k((255, 250, 190)), .8 * ss(.05, .0, x))
    if part == 'wings': C = mix(C, col['greend'], .8 * ss(.006, .003, np.abs((z - 1.34) * .36 - (x - .33) * .44) / .57))
    return C


def detail(part, HP, HN, Scales, noise): return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'visor': .08, 'antenna': .5}.get(part, .30)))
