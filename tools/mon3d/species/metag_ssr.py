"""鋼装竜(ドラゴンのSSR)。橙の体に青い山形の模様。鋼の兜と胸当て、左腕は鋼の三本爪。ぼろぼろの紫の翼の先に黒いシャチを連れる。
兜のとさかは後ろへ流れる刃、胸は丸い炉、模様は背から下りる山形(このゲームだけの形)。"""
import numpy as np
import fire_v1 as B
import human as H
from sculpt import Part, rot, smoothstep as ss
from fire_v1 import MOTION, BONES, BONE_R, BONE_XF, HEAD

NAME = 'metag_ssr'
EXTRA = {'glow': .30, 'dim': .82, 'bound': 2.0}
PALETTE = B.PALETTE
PALETTE.update({'skin': (244, 128, 24), 'dark': (196, 80, 18), 'belly': (252, 160, 60), 'blue': (44, 92, 160), 'claw': (244, 240, 226), 'horn': (124, 84, 50), 'gold': (244, 128, 24), 'spine': (150, 152, 158), 'eye': (255, 210, 60), 'mouth': (130, 24, 24), 'tongue': (232, 80, 70), 'wing_out': (92, 52, 150), 'wing_in': (104, 62, 164), 'wingd': (52, 24, 104), 'steel': (156, 158, 164), 'steeld': (84, 86, 94), 'steell': (228, 230, 236), 'red': (220, 36, 30), 'orca': (34, 34, 40), 'orcaw': (226, 228, 232)})
SHADE = (.50, .42, .46)
TEXEL = {**B.TEXEL, 'plates': 1.0, 'steelarm': 1.0, 'helmet': 1.7, 'orca': .9}


def parts():
    o = [p for p in B.parts() if p.name not in ('tailblade', 'spines')]; g = {p.name: p for p in o}; h = g['head']; h.items = [i for i in h.items if i[2] != 'horn']; g['claws_hand'].only = 'R'
    m = Part('helmet', voxel=.0056, tris=1700, bone='head'); m.soft = .0015; m.xf = HEAD
    m.ball((0, -.17, 1.850), (.150, .180, .112), k=.01, mat='steel'); m.box((0, -.2, 1.698), (.3, .4, .095), k=.006, cut=True, mat='steeld'); m.block((0, -.405, 1.842), (.078, .165, .040), rot(-10), taper=(.62, .9), chip=.35, k=.012, mat='steel'); m.ball((.092, -.318, 1.842), (.040, .050, .024), rot(0, 14, 34), k=.004, cut=True, mat='steeld', mirror=True)
    m.chain([(.030, -.44, 1.866, .014), (.085, -.35, 1.886, .018), (.140, -.24, 1.895, .018), (.148, -.08, 1.86, .018)], k=.006, mat='steel', mirror=True)
    m.chain([(0, -.34, 1.90, .034), (0, -.24, 1.985, .040), (0, -.10, 2.045, .032), (0, .08, 2.075, .018), (0, .20, 2.06, .002)], n=6, k=.010, mat='horn')          # 後ろへ流れるとさか
    m.chain([(.120, -.13, 1.90, .036), (.215, -.12, 1.905, .034), (.285, -.13, 1.965, .026), (.300, -.14, 2.07, .002)], n=5, k=.006, mat='horn', mirror=True); m.cone((.165, -.125, 1.90), (.205, -.12, 1.904), .042, .040, k=.002, mat='steel', mirror=True)
    c = Part('plates', voxel=.0082, tris=2700); c.soft = .0015; c.bones = ['chest', 'spine', 'neck']
    c.block((.120, -.155, 1.360), (.125, .070, .100), rot(-10, 0, -14), taper=(1.1, .8), chip=.3, seed=2, k=.008, mat='steel', mirror=True); c.block((0, -.190, 1.235), (.075, .045, .075), rot(-4), taper=(1.2, .9), chip=.4, seed=3, k=.006, mat='steel')
    c.cone((0, -.215, 1.345), (0, -.262, 1.342), .070, .064, k=.004, mat='steeld'); c.ball((0, -.258, 1.342), (.046, .022, .046), k=.002, mat='red'); [c.box((.19, -.235, z), (.040, .03, .007), rot(0, 0, 24), k=.002, cut=True, mat='steeld', mirror=True) for z in (1.40, 1.372, 1.344)]
    c.chain([(.055, -.215, 1.205, .026), (.140, -.190, 1.165, .027), (.215, -.08, 1.170, .027), (.225, .06, 1.20, .027), (.150, .19, 1.24, .027)], n=6, k=.004, mat='steel', mirror=True)
    c.block((0, .200, 1.29), (.125, .055, .130), rot(6), taper=(1.2, .8), chip=.35, seed=4, k=.006, mat='steel'); c.block((0, .250, 1.30), (.045, .030, .080), rot(6), chip=.4, seed=5, k=.004, mat='steeld'); c.block((0, .272, 1.36), (.020, .014, .022), k=.002, mat='red')
    for y, z in ((.165, 1.46), (.115, 1.53), (.065, 1.60), (.02, 1.67)): c.block((0, y, z), (.052, .034, .032), rot(-40), chip=.35, seed=6, k=.003, mat='steel')
    d = Part('steelarm', voxel=.0080, tris=2600, only=True); d.soft = .0015; d.bones = ['clav', 'arm', 'fore', 'hand']
    d.ball((.345, .02, 1.39), (.150, .145, .135), rot(0, 20, 0), k=.008, mat='steel'); d.cone((.40, -.10, 1.40), (.42, -.150, 1.40), .042, .040, k=.003, mat='steeld'); d.block((.355, -.120, 1.455), (.045, .020, .012), rot(0, 14, 0), k=.002, mat='red'); d.cone((.40, .03, 1.30), (.50, .08, 1.10), .082, .074, k=.004, mat='steeld'); d.block((.445, .03, 1.215), (.075, .085, .055), rot(0, -28, 0), chip=.35, seed=7, k=.004, mat='steel')
    A, E = np.array([.500, .08, 1.10]), np.array([.560, -.17, .84]); d.cone(A, E, .092, .118, k=.004, mat='steel'); u = (E - A) / np.linalg.norm(E - A)
    for t in (.10, .52, .92): d.cone(A + (E - A) * t, A + (E - A) * t + u * .020, .108 + .022 * t, .108 + .022 * t, k=.002, mat='steeld')
    for dx, dy in ((-.075, -.03), (.0, -.075), (.075, -.03)): p = E + u * .03 + [dx, dy, 0]; d.chain([(*(p - u * .05), .040), (*(p + u * .08 + [dx * .25, -.03, 0]), .036), (*(p + u * .20 + [dx * .15, -.01, -.02]), .026), (*(p + u * .32 + [-dx * .3, .05, -.05]), .002)], n=5, k=.004, mat='steel')
    w = Part('orca', voxel=.0070, tris=900, bone='wing3'); w.soft = .002; q = np.array([.700, .62, .74])                                        # 翼の先に連れたシャチ
    w.chain([(*(q + [0, -.20, .0]), .040), (*(q + [0, -.12, .01]), .066), (*(q + [0, .02, .01]), .070), (*(q + [0, .15, .03]), .034), (*(q + [0, .24, .06]), .012)], n=5, k=.02, mat='orca', mirror=True); w.ball(q + [0, -.10, -.038], (.046, .10, .030), k=.004, mat='orcaw', mirror=True)
    w.chain([(*(q + [0, .0, .06]), .026), (*(q + [0, .05, .16]), .003)], n=3, k=.01, mat='orca', mirror=True)
    for s in (-1, 1): w.chain([(*(q + [s * .02, .23, .06]), .016), (*(q + [s * .09, .29, .08]), .003)], n=3, k=.008, mat='orca', mirror=True); w.chain([(*(q + [s * .05, -.05, -.01]), .022), (*(q + [s * .13, .01, -.05]), .003)], n=3, k=.008, mat='orca', mirror=True); w.ball(q + [s * .052, -.135, .030], (.012, .022, .012), k=.002, mat='orcaw', mirror=True)
    return o + [m, c, d, w]


def sheets(): return [{**s, 'scallop': .50} for s in B.sheets() if s['name'].startswith('web')]


def displace(part, P, N): return B.displace(part, P, N) * .25


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; near = lambda n, t=.10: np.linalg.norm(C - col[n], axis=1) < t; up, dn = ss(.35, .9, N[:, 2]), ss(0, -.8, N[:, 2]); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('body', 'head', 'jaw'):
        s = near('skin', .2); C = mix(C, col['dark'], (.35 * ss(.50, .64, noise(P * 6)) + .6 * dn) * s); C = mix(C, k((255, 176, 74)), .45 * up * s)
        if part == 'head': return mix(mix(C, col['steel'], ss(1.798, 1.806, z)), col['steeld'], .5 * dn * (z > 1.80))
        if part != 'body': return C
        C = mix(C, col['belly'], .7 * B.belly_mask(P, N)); v = lambda c, sl, w: ss(w, w * .75, np.abs(z - c - sl))
        back = ss(-.05, .10, N[:, 1])
        for c0 in (1.22, 1.10, .98): C = mix(C, col['blue'], v(c0, -.55 * x, .028) * ss(.20, .17, x) * (y > .05) * (y < .45))                 # 背中の山形
        t = (y * 6.2 + 2.2 * x) % 1; C = mix(C, col['blue'], ss(.21, .18, np.abs(t - .5)) * ss(.36, .42, y) * ss(-.5, -.2, N[:, 2]))                                      # 尾の山形
        q = np.abs(y + .06); C = mix(C, col['blue'], np.maximum(v(.70, -.8 * q, .028), v(.58, -.8 * q, .024)) * ss(.27, .31, x) * (z > .45) * ss(.20, .17, q)); return mix(C, col['blue'], v(1.24, -.8 * np.abs(y - .03), .018) * ss(.40, .44, x) * (z > 1.1))
    if part == 'eyes': return B.paint(part, P, N, C, noise)
    if part == 'wingbone': return mix(np.tile(col['wingd'], (len(P), 1)), col['wing_out'], .5 * up)
    if part == 'orca': return mix(C, k((92, 94, 108)), .5 * up * near('orca'))
    st, sd, hn = near('steel'), near('steeld'), near('horn'); C = mix(C, col['steeld'], (.35 * ss(.52, .64, noise(P * 9)) + .55 * dn) * st); C = mix(C, col['steell'], .7 * up * st); C = mix(C, k((70, 44, 26)), .6 * ss(.5, .62, noise(P * [12, 12, 50])) * hn); return mix(C, k((255, 180, 110)), .7 * ss(.020, .008, np.hypot(x, z - 1.350)) * near('red') * (part == 'plates'))


def detail(part, HP, HN, Scales, noise):
    if part in ('helmet', 'plates', 'steelarm', 'orca'): return lambda q: (noise(q * 50) * .0012, np.ones(len(q)), noise(q * 9), np.full(len(q), .32))
    if part in ('body', 'head', 'jaw', 'wingbone'): return lambda q: (noise(q * [30, 30, 30]) * .004 + noise(q * 90) * .0010, np.ones(len(q)), noise(q * 9), np.full(len(q), .62))
    return B.detail(part, HP, HN, Scales, noise)


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); f = noise(np.c_[u * 9, v * 2.2, u * 0]); c = mix(c, col['wingd'], .8 * ss(.52, .62, f) + .5 * ss(.35, .0, v)); return mix(c, np.array([24, 12, 48]) / 255, .95 * ss(.655, .68, noise(np.c_[u * 7, v * 3.0, u * 0 + 5]))), lambda q: noise(q * [20, 20, 8]) * .010, np.full(len(P), .7)
