"""ガリ(属性 god)。太陽の仮面と、中身のない白い外套。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'god'
MOTION = 'cloak'
PALETTE = {'skin': (250, 246, 244), 'shade': (206, 196, 214), 'lilac': (200, 172, 208), 'lilacd': (140, 104, 160), 'gold': (255, 206, 44), 'goldd': (196, 124, 12), 'goldl': (255, 240, 130), 'brown': (104, 54, 20), 'pink': (244, 206, 210), 'black': (48, 28, 26)}
SHADE = (.56, .48, .58)
BONES = {
    'hips':  (None, (0, .02, .84), (0, .02, .98)), 'spine': ('hips', (0, .02, .98), (0, .02, 1.14)), 'chest': ('spine', (0, .02, 1.14), (0, .02, 1.38)), 'neck': ('chest', (0, .02, 1.40), (0, .0, 1.50)), 'head': ('neck', (0, .0, 1.52), (0, -.02, 1.90)),
    'cape1': ('hips', (0, .10, .80), (0, .22, .46)), 'cape2': ('cape1', (0, .22, .46), (0, .32, .10)), 'skirtL': ('hips', (.24, -.10, .90), (.50, -.28, .12)),
}
BONE_R = {'hips': .3, 'spine': .3, 'chest': .3, 'neck': .15, 'head': .2, 'cape1': .3, 'cape2': .3, 'skirt': .22}
TEXEL = {'mask': 1.6, 'collar': 1.2, 'robe': 1.0}
CM = np.array([0, -.135, 1.665])


def parts():
    r = Part('robe', voxel=.0115, tris=3400); r.bones = ['hips', 'spine', 'chest', 'cape1', 'cape2', 'skirt']
    r.chain([(0, .02, 1.34, .215), (0, .02, 1.10, .27), (0, .03, .80, .35), (0, .04, .46, .47), (0, .05, .06, .64)], n=5, k=.03)
    for a in range(9):
        t = np.radians(a * 20 - 75); r.cone((.24 * np.cos(t), .02 + .24 * np.sin(t), 1.12), (.62 * np.cos(t), .05 + .62 * np.sin(t), .06), .020, .075, k=.07, mirror=True)
    r.chain([(0, .02, 1.42, .175), (0, .02, 1.10, .232), (0, .03, .80, .312), (0, .04, .46, .430), (0, .05, .03, .600)], n=5, k=.01, cut=True, mat='lilac')
    r.cone((0, -.20, 1.42), (0, -.56, .0), .10, .43, k=.012, cut=True, mat='gold'); r.box((0, 0, -.50), (1, 1, .60), k=.006, cut=True, mat='gold'); r.box((0, .75, .0), (.055, .35, .42), k=.02, cut=True, mat='lilac')       # 後ろの切れ込み
    c = Part('collar', voxel=.0085, tris=1300, bone='chest')
    c.cone((0, .02, 1.17), (0, .02, 1.40), .295, .225, k=.006, mat='gold'); c.cone((0, .02, 1.155), (0, .02, 1.395), .305, .238, k=.006, mat='gold')
    for z, q in ((1.165, .306), (1.395, .240)): c.cone((0, .02, z - .012), (0, .02, z + .012), q + .008, q + .006, k=.004, mat='goldl')
    c.cone((0, .02, 1.10), (0, .02, 1.46), .300, .195, k=.004, cut=True, mat='lilacd'); c.cone((0, -.20, 1.46), (0, -.31, 1.05), .09, .19, k=.008, cut=True, mat='goldl')
    for x, y, z, q in ((.225, -.135, 1.275, .052), (.275, .075, 1.280, .050), (.16, .250, 1.282, .050)): c.ball((x, y, z), (q, q, q), k=.008, mat='gold', mirror=True)
    h = Part('hood', voxel=.0095, tris=1200, bone='head')
    h.ball((0, .045, 1.605), (.225, .235, .245), k=.03); h.cone((0, .06, 1.74), (0, .06, 1.925), .155, .012, k=.08); h.chain([(0, .03, 1.42, .21), (0, .03, 1.52, .235)], k=.05); h.ball((0, -.17, 1.62), (.185, .20, .215), k=.02, cut=True, mat='lilacd')
    for a in (-1, 0, 1): h.chain([(0, .285 - abs(a) * .02, 1.52 + a * .06, .012), (.12, .255 - abs(a) * .02, 1.49 + a * .06, .020), (.21, .12, 1.50 + a * .06, .012)], k=.03, mirror=True)
    m = Part('mask', voxel=.0068, tris=1900, bone='head')
    m.ball(CM, (.178, .072, .192), k=.01, mat='gold')
    for i in range(12):
        a = np.radians(90 - i * 30); L, w = ((.350, .068) if i % 3 == 0 else (.305, .058)); u, z = np.cos(a), np.sin(a)
        if u > -.01: m.cone(CM + [.15 * u, .025, .16 * z], CM + [L * u, .035, L * 1.03 * z], w, .003, k=.006, mat='gold', mirror=u > .01)
    for s in (0,):
        m.chain([(0, -.200, 1.745, .012), (0, -.225, 1.665, .018), (0, -.232, 1.640, .024)], k=.012, mat='gold'); m.ball((.020, -.215, 1.636), (.016, .016, .013), k=.008, mat='gold', mirror=True)
        m.chain([(.018, -.202, 1.742, .010), (.075, -.192, 1.762, .013), (.130, -.170, 1.735, .008)], k=.012, mat='gold', mirror=True); m.ball((.074, -.198, 1.700), (.040, .024, .021), rot(0, 4, 14), k=.006, cut=True, mat='brown', mirror=True)
        m.chain([(0, -.206, 1.583, .013), (.022, -.204, 1.586, .012), (.045, -.195, 1.578, .004)], k=.006, mat='gold', mirror=True); m.chain([(0, -.206, 1.561, .014), (.030, -.200, 1.566, .008)], k=.006, mat='gold', mirror=True); m.ball((0, -.196, 1.520), (.040, .026, .030), k=.03, mat='gold'); m.ball((.095, -.165, 1.625), (.045, .030, .040), k=.03, mat='gold', mirror=True)
    s = Part('rays', voxel=.0085, tris=360, bone='head')            # 後ろに見える黒い光の輪
    for i in range(7):
        a = np.radians(90 - i * 26); u, z = np.cos(a), np.sin(a)
        if u > -.01 and z > -.45: s.cone((.14 * u, .12, 1.70 + .15 * z), (.300 * u, .13, 1.70 + .335 * z), .050, .003, k=.004, mat='black', mirror=u > .01)
    return [r, c, h, m, s]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; w = C.min(1) > .85; g = (C[:, 0] > .85) & (C[:, 2] < .5)
    if part == 'robe':
        C = mix(C, col['shade'], .55 * ss(.4, .8, noise(P * [8, 8, 2])) * w); bk = ss(.05, .25, y)
        C = mix(C, col['pink'], .9 * bk * ss(.62, .40, z + .12 * noise(P * 5)) * ss(.42, .30, x) * w)
        # 背中の刺しゅう: 段ごとに色が変わる模様
        u, v = x * 13, z * 15; cell = noise(np.c_[np.floor(u), np.floor(v), u * 0 + 3]); tri = (np.abs(u % 1 - .5) * 2 < (v % 1)); band = bk * ss(.13, .17, x) * ss(.42, .36, x) * ss(.18, .22, z) * ss(1.02, .96, z)
        for lo, hi, cn in ((.54, .62, 'gold'), (.62, .80, 'lilacd'), (.44, .54, 'lilac'), (.20, .44, 'pink')): C = mix(C, col[cn], .85 * band * np.maximum(tri, cell > .5) * ((cell > lo) & (cell <= hi)) * w)
        C = mix(C, col['gold'], .8 * band * ss(.06, .03, np.abs(v % 3 - 1.5)) * w)
        li = ~w & ~g; C = mix(C, col['lilacd'], (.5 * ss(.4, .8, noise(P * [7, 7, 1.5])) + .35 * ss(.5, 1.2, z)) * li)
    if part in ('collar', 'mask'):
        C = mix(C, col['goldd'], (.55 * ss(.0, .8, -N[:, 2]) + .25 * ss(.45, .8, noise(P * 6))) * g); C = mix(C, col['goldl'], .6 * ss(.3, .9, N[:, 2]) * g)
        if part == 'collar':
            a = np.arctan2(P[:, 0], y - .02) * 5; q = np.abs(noise(np.c_[np.abs(np.sin(a)) * 3.4, z * 26, z * 0]) - .5); C = mix(C, col['goldd'], .85 * ss(.05, .02, q) * g * ss(.02, .03, np.abs(z - 1.165)) * ss(.02, .03, np.abs(z - 1.395)))
    if part == 'hood': C = mix(C, col['shade'], .5 * ss(1.62, 1.44, z) * w)
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'mask': .24, 'collar': .28}.get(part, .80)

    def f(q):
        if part in ('robe', 'hood'): g = noise(q * [13, 13, 3]); return g * .010 + noise(q * 130) * .0007, .75 + .25 * g, .5 * g + .5, np.full(len(q), r)
        if part == 'collar': a = np.arctan2(q[:, 0], q[:, 1] - .02) * 5; k = noise(np.c_[np.abs(np.sin(a)) * 3.4, q[:, 2] * 26, q[:, 2] * 0]); return -ss(.06, .02, np.abs(k - .5)) * .004, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r)
        return noise(q * 40) * .0010, np.ones(len(q)), noise(q * 8), np.full(len(q), r) + .14 * noise(q * 20)
    return f
