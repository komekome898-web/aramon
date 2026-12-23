"""黒い魔獣(ドラゴンのSSR)。盛り上がった筋肉の黒い体、赤い目、コウモリの翼。頭には前へ巻く象牙色の太い角が左右にそろい、尾の先も角と同じ色。"""
import numpy as np
import fire_v1 as B
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss
from fire_v1 import MOTION, BONES, BONE_R, BONE_XF, HEAD

NAME = 'zod_ssr'
EXTRA = {'glow': .28, 'dim': .90, 'bound': 2.0}
PALETTE = B.PALETTE
PALETTE.update({'skin': (46, 44, 50), 'dark': (18, 17, 22), 'belly': (60, 57, 62), 'claw': (214, 196, 160), 'horn': (214, 176, 112), 'hornd': (128, 92, 50), 'gold': (46, 44, 50), 'spine': (34, 32, 38), 'eye': (255, 44, 24), 'mouth': (110, 26, 22), 'tongue': (150, 50, 44), 'wing_out': (36, 34, 40), 'wing_in': (58, 48, 48)})
SHADE = (.44, .42, .48)
TEXEL = {**B.TEXEL, 'horns': 1.2}


def parts():
    o = [p for p in B.parts() if p.name != 'tailblade']; h = next(p for p in o if p.name == 'head'); h.items = [i for i in h.items if i[2] != 'horn']; b = next(p for p in o if p.name == 'body')
    b.ball((.25, .02, 1.38), (.18, .16, .165), k=.05, mirror=True); b.ball((.395, .02, 1.32), (.125, .125, .15), k=.04, mirror=True); b.ball((.525, -.01, 1.02), (.092, .102, .11), k=.04, mirror=True); b.ball((.135, -.135, 1.33), (.155, .080, .095), rot(0, 14, -10), k=.02, mirror=True)
    for z in (1.18, 1.09, 1.00): b.ball((.060, -.180, z), (.062, .040, .040), k=.012, mirror=True)
    b.ball((.30, -.08, .66), (.150, .150, .20), k=.04, mirror=True)
    for x, y, z in ((.115, -.20, 1.80), (.125, -.13, 1.76), (.12, -.06, 1.72)): tuft(h, (x, y, z), (1, .5, .1), .11, .032, k=.012, mirror=True)                      # ほおの逆立つ毛
    a = Part('horns', voxel=.0072, tris=1300, bone='head'); a.soft = .002; a.xf = HEAD; a.chain([(.070, -.10, 1.875, .056), (.135, -.06, 1.975, .064), (.245, -.07, 2.020, .062), (.325, -.14, 1.960, .054), (.335, -.24, 1.880, .042), (.330, -.34, 1.880, .024), (.345, -.42, 1.935, .002)], n=7, k=.006, mat='horn', mirror=True)
    t = Part('tailhorn', voxel=.0070, tris=420, bone='tail5'); t.soft = .002; t.chain([(0, 1.46, .355, .046), (0, 1.62, .44, .046), (0, 1.78, .58, .030), (0, 1.86, .74, .002)], n=5, k=.006, mat='horn'); t.cone((0, 1.66, .47), (0, 1.84, .50), .026, .002, k=.010, mat='horn')
    return o + [a, t]


def sheets(): return [s for s in B.sheets() if s['name'].startswith('web')]
def displace(part, P, N): return B.displace(part, P, N) * 0


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; z = P[:, 2]
    if part in ('horns', 'tailhorn'): return mix(mix(C, col['hornd'], .6 * ss(.50, .64, noise(P * [18, 18, 50])) + .5 * ss(0, -.8, N[:, 2])), k((246, 224, 176)), .5 * ss(.3, .9, N[:, 2]))
    if part in ('body', 'head', 'jaw', 'wingbone', 'spines'):
        s = C.max(1) < .30; C = mix(C, col['dark'], (.7 * ss(.46, .62, noise(P * 9)) + .5 * ss(0, -.8, N[:, 2])) * s); C = mix(C, k((104, 100, 112)), .45 * ss(.35, .95, N[:, 2]) * s); return mix(C, k((84, 60, 54)), .35 * ss(.58, .68, noise(P * 4 + 3)) * s)
    if part == 'eyes': return B.paint(part, P, N, C, noise)
    return C


detail = B.detail


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; c = np.tile(base, (len(P), 1)); c = mix(c, col['dark'], .6 * ss(.46, .62, noise(P * [9, 9, 4])) + .4 * ss(.12, .03, np.minimum(u, 1 - u))); return mix(c, np.array([112, 84, 74]) / 255, .35 * ss(.55, .68, noise(P * 5 + 2)) + .3 * ss(.88, 1, v)), lambda q: noise(q * [24, 24, 8]) * .008, np.full(len(P), .42)
