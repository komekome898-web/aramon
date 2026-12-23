"""超特急ワームライナー(ワームのSSR)。列車のような装甲の虫。赤と白の甲、黒と赤の操縦席、鋼の角と牙。"""
import numpy as np
import warm_v1 as B
import human as H
from sculpt import Part, rot, smoothstep as ss
from warm_v1 import MOTION, BONES, BONE_R

NAME = 'warm_ssr'
CRISP = True
EXTRA = {'glow': .32, 'dim': .78, 'bound': 1.7}
PALETTE = {'skin': (206, 26, 34), 'red': (206, 26, 34), 'redd': (112, 10, 20), 'white': (240, 240, 244), 'shade': (168, 172, 186), 'steel': (170, 176, 188), 'steeld': (66, 70, 82), 'steell': (240, 244, 250), 'dark': (42, 44, 54), 'black': (22, 22, 28), 'green': (60, 255, 140), 'amber': (255, 150, 30), 'canopy': (112, 14, 22), 'blue': (50, 96, 190), 'cream': (66, 70, 82)}
SHADE = (.48, .44, .50)
TEXEL = {'head': 1.7, 'canopy': 1.8, 'lamps': 1.6, 'rear': 1.4}


W = .215


def plate(P): return ((P[:, 1] + .20 * np.abs(P[:, 0]) ** 1.5 + 3) / W) % 1.0


def parts():
    f = {p.name: p for p in B.parts()}['feet']; b = Part('body', voxel=.0120, tris=3400); b.bones = ['hips', 'spine', 'chest', 'tail1', 'tail2']; b.ball((0, -.06, .46), (.74, .50, .56), k=.05); b.ball((0, .34, .52), (.80, .60, .68), k=.12); b.ball((0, .72, .44), (.66, .46, .52), k=.14); b.ball((0, .98, .36), (.42, .30, .32), k=.12); b.box((0, .2, -.30), (1.2, 1.6, .36), k=.06, cut=True)
    h = Part('head', voxel=.0100, tris=2600, bone='head'); h.soft = .0025; h.ball((0, -.54, .36), (.74, .52, .32), k=.02, mat='white'); h.ball((0, -.50, .52), (.54, .40, .20), k=.06, mat='white'); h.box((0, -.6, -.03), (1.2, 1.0, .13), k=.01, cut=True, mat='steeld'); h.ball((0, -.54, .115), (.76, .54, .050), k=.004, mat='steeld')
    h.ball((.52, -.74, .52), (.150, .150, .120), k=.03, mat='white', mirror=True); h.ball((.50, -.86, .53), (.108, .080, .100), k=.004, cut=True, mat='black', mirror=True); h.block((0, -1.00, .335), (.24, .080, .060), rot(-10), taper=(.9, .8), chip=.12, k=.012, mat='white'); h.block((0, -1.07, .330), (.060, .035, .045), chip=.15, seed=3, k=.004, mat='steel')
    for x in (.115, .185): h.box((x, -1.075 + x * .10, .335), (.030, .012, .016), rot(0, 0, 8), round=.003, k=.002, mat='green', mirror=True)
    h.block((.66, -.60, .40), (.10, .17, .13), rot(0, 14, 24), taper=(.9, .8), chip=.2, seed=6, k=.012, mat='white', mirror=True); h.cone((.62, -.80, .37), (.635, -.850, .36), .050, .046, k=.003, mat='steeld', mirror=True)
    c = Part('canopy', voxel=.0090, tris=1700, bone='head'); c.soft = .002; H.stack(c, [(1.20, .17, .13, -.36), (1.06, .27, .25, -.44), (.84, .35, .38, -.54), (.62, .33, .47, -.60), (.44, .25, .50, -.62)], n=60, mat='canopy', k=.03); c.block((0, -.36, 1.23), (.125, .11, .055), taper=(.7, .7), chip=.15, k=.008, mat='dark')
    for x0, z0, y0, x1, z1, y1 in ((.17, 1.18, -.44, .30, .86, -.76), (.30, .86, -.76, .25, .50, -1.00)): c.chain([(x0, y0, z0, .058), (x1, y1, z1, .066)], n=2, k=.012, mat='dark', mirror=True)
    c.chain([(.105, -.650, 1.07, .014), (.080, -.800, .95, .014), (0, -.900, .86, .015)], n=3, k=.004, mat='steell', mirror=True); c.block((0, -1.02, .74), (.028, .024, .055), rot(-20), chip=.2, k=.003, mat='steell'); c.ball((0, -.755, 1.03), (.030, .020, .018), k=.002, mat='green')
    l = Part('lamps', voxel=.0070, tris=460, bone='head'); l.ball((.50, -.830, .53), (.075, .055, .070), k=.001, mat='black', mirror=True); l.ball((.485, -.872, .525), (.036, .024, .032), k=.001, mat='green', mirror=True)
    t = Part('tusk', voxel=.0085, tris=1300, bone='claw'); t.soft = .002; t.chain([(.66, -.62, .34, .115), (.76, -.80, .36, .110), (.775, -.98, .27, .080), (.70, -1.10, .15, .048), (.60, -1.15, .055, .004)], n=6, k=.02, mat='steel', mirror=True); t.block((.75, -.70, .43), (.105, .16, .060), rot(-8, 16, 14), taper=(.8, .8), chip=.2, k=.006, mat='white', mirror=True); t.chain([(.60, -.80, .30, .055), (.63, -.98, .24, .046), (.57, -1.08, .14, .026), (.50, -1.11, .08, .003)], n=5, k=.01, mat='steeld', mirror=True)
    n = Part('horn', voxel=.0085, tris=620); n.soft = .0015; n.bones = ['spine', 'hips']; n.cone((0, .28, 1.16), (0, .29, 1.27), .135, .105, k=.006, mat='steeld'); n.cone((0, .29, 1.25), (0, .31, 1.76), .090, .003, k=.004, mat='steel')
    r = Part('rear', voxel=.0095, tris=1900, bone='tail2'); r.soft = .002; r.block((0, 1.10, .36), (.44, .16, .24), taper=(.86, .9), chip=.12, k=.006, mat='white'); r.block((0, 1.12, .125), (.42, .15, .060), chip=.15, seed=8, k=.004, mat='steel'); r.box((0, 1.28, .43), (.165, .080, .125), round=.012, k=.004, cut=True, mat='black')
    r.cone((.0, 1.18, .42), (.0, 1.30, .42), .088, .082, k=.003, mat='steeld'); r.cone((.0, 1.28, .42), (.0, 1.66, .50), .078, .003, k=.003, mat='steel'); [r.cone((x, 1.20, z), (x, 1.265, z), q, q * .9, k=.002, mat='steeld', mirror=True) for x, z, q in ((.115, .49, .034), (.120, .38, .040))]
    r.box((.31, 1.255, .235), (.085, .020, .030), round=.006, k=.002, mat='red', mirror=True); r.box((.31, 1.252, .315), (.045, .018, .016), round=.004, k=.002, mat='amber', mirror=True)
    return [b, f, h, c, l, t, n, r]


def sheets(): return []
def displace(part, P, N): return ss(.16, .26, P[:, 2]) * .022 * ss(1, .90, plate(P)) if part == 'body' else np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up, dn = ss(.35, .9, N[:, 2]), ss(.0, -.7, N[:, 2]); L = lambda d, w=.006: ss(w, w * .5, d)
    if part == 'body':
        f = plate(P); r = np.floor((y + .20 * x ** 1.5 + 3) / W); a = np.arctan2(x, z - .1); wh = (r % 3 == 1) | ((a > .62) & (a < .98) & (r % 3 == 2)); C = np.where((z < .17)[:, None], col['steeld'], np.where(wh[:, None], col['white'], col['red'])); C = mix(C, np.where(wh[:, None], col['shade'], col['redd']), .35 * ss(.52, .60, noise(P * 6)) + .5 * dn); C = mix(C, col['dark'], .85 * np.maximum(ss(.07, .03, f), L(np.abs(((a / .36 + .5 * (r % 2)) % 1) - .5) * .36 * .7, .008)) * (z > .17)); return mix(C, col['steeld'], .8 * ss(.010, .007, np.hypot((((a / .36 + .5 * (r % 2)) % 1) - .12) * .25, (f - .5) * W)) * (z > .17))
    if part == 'feet': return mix(np.tile(col['dark'], (len(P), 1)), col['steel'], .6 * up)
    w = np.linalg.norm(C - col['white'], axis=1) < .14; s = np.linalg.norm(C - col['steel'], axis=1) < .14; C = mix(C, col['shade'], (.7 * dn + .4 * ss(.54, .60, noise(P * 7))) * w); C = mix(C, col['steell'], .8 * ss(.2, .8, N[:, 2] * .6 + N[:, 0] * .5) * s); C = mix(C, col['steeld'], .7 * ss(.1, -.6, N[:, 2] * .6 + N[:, 0] * .5) * s)
    if part == 'head':
        zz = z - .205 - .035 * H.zig(np.arctan2(x, -(y + .45)) * 4.5); fr = w * (y < -.35); C = mix(C, col['black'], L(np.abs(zz), .013) * fr); C = mix(C, col['red'], L(np.abs(zz + .034), .013) * fr); C = mix(C, col['blue'], L(np.abs(zz + .062), .009) * fr); a = np.arctan2(x, -(y + .45)); C = mix(C, k((104, 108, 124)), .85 * np.maximum(L(np.abs(z - .47 + .10 * x), .006), L(np.abs(a - .62) * .5, .006) * (z > .26)) * w * (y < -.5)); return mix(C, col['blue'], .9 * (np.abs(x - .52) < .035) * (np.abs(z - .345) < .030) * (np.sin(z * 330) > -.2) * (np.sin(x * 330) > -.5) * w * (y < -.6))
    if part == 'canopy': cn = np.linalg.norm(C - col['canopy'], axis=1) < .12; e = .075 + .10 * ss(.55, 1.15, z); C = mix(C, k((186, 44, 48)), .5 * up * cn); C = mix(C, col['dark'], ss(.004, -.004, x - e) * cn); C = mix(C, k((112, 118, 134)), .9 * L(np.abs(x - e), .006) * cn); cn = cn & (x > e); C = mix(C, k((78, 8, 16)), .85 * np.maximum(L(np.abs(x - .035 - .10 * (1.05 - z)), .006), L(np.abs(((z / .115) % 1) - .5) * .115, .006) * (x > .05 + .10 * (1.05 - z))) * cn); return mix(C, k((106, 112, 128)), .6 * up * (np.linalg.norm(C - col['dark'], axis=1) < .1))
    if part == 'lamps': return mix(C, np.ones(3), .8 * ss(.016, .006, np.hypot(x - .480, z - .530)) * (C[:, 1] > .8))
    if part in ('horn', 'tusk'): C = mix(C, col['steeld'], .7 * ss(.10, .04, (z * 13 + y * 5) % 1) * s)
    if part == 'rear': C = mix(C, col['red'], ss(.29, .30, x + .25 * (z - .3)) * w * (z > .42) + ss(.38, .385, x) * w); C = mix(C, k((92, 96, 112)), .85 * L(np.abs(z - .265), .006) * w); C = mix(C, col['steeld'], .9 * (np.sin(z * 210) > .2) * (np.abs(x - .235) < .035) * (np.abs(z - .50) < .060) * (y > 1.15) * w)
    return C


def detail(part, HP, HN, Scales, noise): return lambda q: (noise(q * 30) * .0010, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'horn': .18, 'tusk': .22, 'lamps': .06, 'canopy': .2}.get(part, .34)))
