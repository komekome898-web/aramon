"""ピクシー(属性 pixie)。赤い毛皮の服を着た小悪魔。コウモリの翼と矢じりの尾。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'pixie'
MOTION = 'imp'
EXTRA = {'bound': 1.55}
PALETTE = {'skin': (255, 228, 214), 'fur': (222, 40, 76), 'furd': (140, 16, 50), 'furl': (252, 104, 124), 'hair': (240, 50, 86), 'haird': (156, 20, 62), 'horn': (206, 164, 134), 'hornd': (120, 80, 66), 'white': (255, 246, 240), 'bone': (196, 28, 62), 'claw': (240, 206, 176), 'fout': (206, 36, 70), 'finn': (150, 70, 150)}
SHADE = (.56, .36, .42)
BONES = {**H.BONES, 'hair1': ('head', (0, .14, 1.50), (0, .20, 1.28)), 'skirtL': ('hips', (.06, .02, .82), (.15, .02, .58)),
         'tail1': ('hips', (0, .12, .86), (0, .28, .74)), 'tail2': ('tail1', (0, .28, .74), (0, .44, .58)), 'tail3': ('tail2', (0, .44, .58), (0, .62, .52)), 'tail4': ('tail3', (0, .62, .52), (0, .84, .60)),
         'wingAL': ('chest', (.06, .12, 1.16), (.26, .22, 1.20)), 'wingBL': ('wingAL', (.26, .22, 1.20), (.42, .24, 1.50)), 'wing1L': ('wingBL', (.42, .24, 1.50), (.86, .30, 1.10)), 'wing2L': ('wingBL', (.42, .24, 1.50), (.62, .30, .92))}
BONE_R = {**H.BONE_R, 'skirt': .16}
TEXEL = {'head': 2.0, 'membrane': .8}
TIP, W0 = (.42, .24, 1.50), (.26, .22, 1.20)


def parts():
    b = Part('body', voxel=.0076, tris=2300); b.bones = H.BODY; H.body(b)
    b.chain(H.part_of(H.ARM, .815, 1.00, .013), k=.012, mat='fur', mirror=True); b.chain(H.part_of(H.LEG, .13, .44, .014), k=.014, mat='fur', mirror=True)
    for i in range(7):                       # 毛皮のふちのぎざぎざ
        a = i * 2 * np.pi / 7; c, s = np.cos(a), np.sin(a)
        b.cone((.11 + .052 * c, -.008 + .052 * s, .43), (.108 + .068 * c, -.008 + .068 * s, .50), .022, .003, k=.008, mat='fur', mirror=True); b.cone((.118 + .038 * c, .024 + .038 * s, .15), (.12 + .054 * c, .024 + .054 * s, .085), .020, .003, k=.008, mat='fur', mirror=True)
        b.cone((.312 + .036 * c, .028 + .036 * s, .985), (.300 + .048 * c, .03 + .048 * s, 1.045), .017, .003, k=.008, mat='fur', mirror=True); b.cone((.395 + .028 * c, -.035 + .028 * s, .825), (.405 + .040 * c, -.045 + .040 * s, .775), .015, .003, k=.008, mat='fur', mirror=True)
    d = Part('dress', voxel=.0084, tris=2400); d.bones = ['hips', 'spine', 'chest', 'neck', 'clav', 'skirt', 'thigh']
    d.chain(H.fat(H.TORSO, .018), k=.03, mat='fur'); d.chain([(0, .02, .92, .112), (0, .02, .78, .172), (0, .02, .66, .205)], k=.05, mat='fur'); d.cone((.04, .02, 1.22), (.145, .02, 1.205), .064, .058, k=.03, mat='fur', mirror=True); d.chain([(0, .018, 1.24, .062), (0, .010, 1.315, .054)], k=.02, mat='fur')
    H.fringe_ring(d, .68, .190, .13, 'fur', n=9, rad=.038, out=.22, k=.025, seed=2); d.chain([(0, .02, .74, .10), (0, .02, .62, .168), (0, .02, .46, .22)], k=.006, cut=True, mat='furd'); d.chain([(.09, .015, .82, .10), (.10, .0, .66, .088)], k=.02, mat='furd', mirror=True)
    for x in (.10, .145, .16): tuft(d, (x, -.03 + (x - .1), 1.235), (.8, -.2, -.6), .085, .026, k=.012, mat='fur', mirror=True)
    h = Part('head', voxel=.0062, tris=760, bone='head'); H.head(h, ears=.05)
    r = Part('hair', voxel=.0085, tris=2300); r.bones = ['head', 'hair1']; H.hair(r, back=1.315, side=1.36, fringe=1.565, n=7, flare=.035, vol=1.02)
    n = Part('horn', voxel=.0066, tris=560, bone='head'); a = np.linspace(0, 1, 9)
    n.chain([(.150 + .075 * np.sin(4.6 * t), .02 + .03 * t, 1.735 + .058 * (1 - np.cos(4.6 * t)) - .02, .050 * (1 - .82 * t)) for t in a], n=3, k=.004, mat='horn', mirror=True)
    w = Part('wingbone', voxel=.0068, tris=760); w.bones = ['wingA', 'wingB', 'wing1', 'wing2']; w.chain([(.05, .10, 1.15, .030), (.15, .18, 1.16, .026), (*W0, .026), (.33, .23, 1.36, .024), (*TIP, .024)], k=.012, mat='bone', mirror=True); w.chain([(*TIP, .026), (.425, .22, 1.58, .020), (.400, .20, 1.655, .002)], n=4, k=.006, mat='claw', mirror=True)
    for e in ((.86, .30, 1.10), (.62, .30, .92)): m = (np.array(TIP) + e) / 2 + [.03, .02, .05]; w.chain([(*TIP, .018), (*m, .013), (*e, .004)], k=.006, mat='bone', mirror=True)
    t = Part('tail', voxel=.0068, tris=620); t.bones = ['tail1', 'tail2', 'tail3', 'tail4']; t.chain([(0, .10, .87, .024), (0, .28, .74, .020), (0, .44, .58, .017), (0, .62, .52, .015), (0, .80, .58, .014)], k=.01, mat='fur'); t.block((0, .87, .612), (.060, .055, .013), rot(22), taper=(1, 1), chip=.9, k=.006, mat='fur'); t.cone((0, .86, .60), (0, .98, .655), .040, .002, k=.02, mat='fur'); t.cone((.02, .85, .60), (.092, .80, .575), .022, .002, k=.012, mat='fur', mirror=True)
    k = Part('heart', voxel=.0045, tris=140, bone='chest'); k.ball((.016, -.112, 1.165), (.021, .012, .021), k=.006, mat='white', mirror=True); k.cone((.0, -.114, 1.158), (0, -.114, 1.122), .022, .003, k=.008, mat='white')
    return [b, d, h, r, n, w, t, k]


def sheets():
    S = dict(name='membrane', scallop=.26, sag=.03, res=(6, 7), out='fout', inn='finn', facing=(0, 1, 0), bones=['wingA', 'wingB', 'wing1', 'wing2'], top=None); A = [TIP, (.68, .32, 1.36), (.86, .30, 1.10)]; B = [TIP, (.55, .30, 1.24), (.62, .30, .92)]
    return [dict(a=A, b=B, **S), dict(a=B, b=[(.42, .24, 1.50), (.30, .23, 1.26), (.24, .20, .98)], **S)]


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head': C = H.face(P, C, (244, 60, 96), (120, 10, 40), (90, 18, 40), mix, tilt=.26, h=.044, smile=1.4, blush=(255, 140, 140), browtilt=.2, brow=(170, 24, 60))
    elif part == 'hair': C = mix(C, col['haird'], .65 * ss(.42, .8, noise(P * [18, 18, 2.6]))); C = H.shine(P, C, mix, (255, 176, 190))
    elif part in ('body', 'dress', 'tail'):
        f = C[:, 1] < .5; C = mix(C, col['furd'], .65 * ss(.45, .8, noise(P * [26, 26, 7])) * f); C = mix(C, col['furl'], .45 * ss(.60, .85, noise(P * [30, 30, 8] + 4)) * f)
        if part == 'body': C = mix(C, np.array([252, 170, 160]) / 255, .35 * ss(.06, .0, np.abs(z - .46)) * ~f)
    elif part == 'horn': C = mix(C, col['hornd'], .6 * ss(.4, .7, np.abs(np.sin(np.arctan2(z - 1.77, x - .17) * 7))))
    elif part == 'wingbone': C = mix(C, col['furd'], .5 * ss(.4, .8, noise(P * 14)) * (C[:, 1] < .5))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': return (*H.strands(q, noise), np.full(len(q), .36))
        if part in ('dress', 'tail'): g = noise(q * [44, 44, 11]); return g * .006 + noise(q * [100, 100, 24]) * .0015, .7 + .3 * g, .5 * g + .3, np.full(len(q), .7)
        return noise(q * [60, 60, 16]) * .0008 * (part != 'head'), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .48)
    return f


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['furd'], .5 * ss(.35, .0, np.minimum(u, 1 - u)) + .35 * noise(P * 8)); c = mix(c, col['furl'], .35 * ss(.5, 1, v))
    return c, lambda q: noise(q * 34) * .0030, np.full(len(P), .5)
