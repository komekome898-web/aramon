"""キジン(属性 ogre)。金の長い髪と大きな黒い腕を持つ鬼。右手に木のうちわ棒。"""
import numpy as np
import human as H
from sculpt import Part, rot, tuft, smoothstep as ss

NAME = 'ogre'
MOTION = 'brawler'
EXTRA = {'bound': 1.5}
PALETTE = {'skin': (226, 68, 42), 'skind': (156, 30, 24), 'fur': (252, 238, 200), 'furd': (214, 176, 116), 'black': (46, 44, 52), 'blackl': (96, 92, 104), 'hair': (252, 220, 132), 'haird': (216, 146, 58), 'horn': (255, 214, 60), 'hornm': (240, 92, 40), 'hornd': (44, 50, 92), 'gold': (250, 200, 96), 'wood': (190, 130, 70), 'woodd': (112, 68, 36), 'woodl': (246, 218, 176)}
SHADE = (.48, .32, .32)
BONES = {**H.BONES, **H.HAIR, 'skirtL': ('hips', (.06, .02, .84), (.16, .02, .60)), 'toolL': ('handL', (.43, -.09, .66), (.43, -.8, .5))}
BONES['handL'] = ('foreL', (.40, -.04, .80), (.44, -.09, .60))
BONE_R = {**H.BONE_R, 'fore': .10, 'hand': .10}
TEXEL = {'head': 2.0, 'arm': .9}


def parts():
    b = Part('body', voxel=.0076, tris=2100); b.bones = H.BODY; H.body(b, hands=False, w=1.05)
    b.chain(H.fat(H.LEG, .006), k=.01, mirror=True); b.chain(H.part_of(H.LEG, .10, .60, .012), k=.012, mat='black', mirror=True); b.ball((.122, -.030, .048), (.052, .108, .050), k=.03, mat='black', mirror=True)
    for i in range(6):
        a = i * np.pi / 3; b.cone((.102 + .075 * np.cos(a), .0 + .075 * np.sin(a), .57), (.098 + .092 * np.cos(a), .002 + .092 * np.sin(a), .665), .030, .003, k=.012, mat='black', mirror=True)
    for z in (1.115, 1.09): b.cone((.232, .028, z), (.236, .028, z), .050, .050, k=.002, mat='gold', mirror=True)
    d = Part('vest', voxel=.0086, tris=2400); d.bones = ['hips', 'spine', 'chest', 'clav', 'skirt']          # 毛皮の胴着と腰巻き
    d.chain(H.fat(H.TORSO, .020), k=.03, mat='fur'); d.chain([(0, .02, .90, .118), (0, .02, .76, .182)], k=.05, mat='fur'); d.cone((.05, .02, 1.225), (.145, .02, 1.205), .066, .062, k=.03, mat='fur', mirror=True)
    H.fringe_ring(d, .80, .170, .15, 'fur', n=9, rad=.042, out=.28, k=.025, seed=4); H.fringe_ring(d, 1.20, .125, .10, 'fur', n=7, rad=.032, out=.35, k=.020, seed=6); H.fringe_ring(d, 1.03, .100, .10, 'fur', n=8, rad=.030, out=.22, k=.020, seed=7); d.chain([(0, .02, .80, .10), (0, .02, .56, .19)], k=.006, cut=True, mat='furd'); d.chain([(.09, .015, .82, .10), (.10, .0, .68, .092)], k=.02, mat='furd', mirror=True)
    d.chain([(0, -.14, .905, .016), (.10, -.10, .915, .016), (.15, .03, .92, .015), (.0, .155, .92, .016)], n=6, k=.004, mat='gold', mirror=True)
    m = Part('arm', voxel=.0095, tris=2400); m.bones = ['arm', 'fore', 'hand']               # ひじから先の大きな腕
    m.chain([(.305, .028, 1.01, .052), (.345, .008, .92, .092), (.392, -.030, .80, .124), (.420, -.060, .70, .112), (.428, -.075, .645, .085)], k=.03, mat='black', mirror=True)
    for z0, r, n_, l in ((.985, .058, 7, .12), (.90, .092, 8, .13)):
        for i in range(n_):
            a = i * 2 * np.pi / n_ + z0; c, s = np.cos(a), np.sin(a); x0 = np.interp(z0, [.80, 1.01], [.392, .305]); y0 = np.interp(z0, [.80, 1.01], [-.03, .028]); m.cone((x0 + r * c, y0 + r * s, z0), (x0 + .030 + (r + .035) * c, y0 - .02 + (r + .035) * s, z0 - l), .030, .003, k=.014, mat='fur', mirror=True)
    for i, dy in enumerate((-.062, -.022, .020, .056)):
        y = -.075 + dy; m.chain([(.440, y, .640, .034), (.462, y - .004, .580, .033), (.430, y - .008, .545, .031), (.392, y - .006, .575, .026)], n=4, k=.012, mat='black', mirror=True)
    m.chain([(.395, -.150, .690, .034), (.385, -.190, .640, .030), (.400, -.188, .590, .020)], n=4, k=.014, mat='black', mirror=True)
    h = Part('head', voxel=.0062, tris=820, bone='head'); H.head(h, ears=.10)
    r = Part('hair', voxel=.0092, tris=3400); r.bones = ['head', 'hair1', 'hair2']; H.hair(r, back=.84, side=1.02, fringe=1.565, n=8, flare=.17, vol=1.05, curl=.035)
    for a, z, l in ((60, 1.66, .17), (100, 1.60, .16), (75, 1.45, .20), (105, 1.36, .18)): t = np.radians(a); tuft(r, (.19 * np.sin(t), .02 + .19 * np.cos(t), z), (np.sin(t), np.cos(t), -.45), l, .050, bend=(0, 0, .5), k=.02, mat='hair', mirror=True)
    n = Part('horn', voxel=.0066, tris=420, bone='head'); n.chain([(.085, -.115, 1.735, .042), (.108, -.135, 1.82, .038), (.122, -.125, 1.92, .024), (.122, -.095, 2.03, .002)], k=.006, mat='hornd', mirror=True)
    w = Part('club', voxel=.0078, tris=1100, bone='tool', only='R'); R = rot(12); o = np.array([.430, -.085, .615]); f = np.array([0, -np.cos(np.radians(12)), -np.sin(np.radians(12))])
    w.chain([(*(o - f * .16), .030), (*(o + f * .10), .027), (*(o + f * .34), .040)], k=.004, mat='wood')
    for i in range(7):
        a = np.radians(-42 + i * 14); g = np.array([np.sin(a), f[1] * np.cos(a), f[2] * np.cos(a)]); L = .40 - .05 * abs(i - 3) / 3; w.cone(o + f * .30, o + f * .30 + g * L, .030, .040, k=.010, mat='wood')
    for a in (-60, 60): g = np.array([np.sin(np.radians(a)), f[1] * .5, f[2] * .5]); w.cone(o + f * .32, o + f * .32 + g * .17, .038, .003, k=.012, mat='woodd')
    return [b, d, m, h, r, n, w]


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; red = (C[:, 0] > .6) & (C[:, 1] < .45); fur = C.min(1) > .6; blk = C.max(1) < .35
    if part == 'head': C = H.face(P, C, (250, 206, 40), (150, 84, 10), (70, 20, 16), mix, tilt=.30, h=.040, smile=-.6, browtilt=.35, brow=(214, 150, 60), mouth=(110, 20, 20), cat=True); C = mix(C, col['gold'], ss(.009, .004, np.abs(np.hypot(x - .135, z - 1.435) - .018)) * ss(-.09, -.12, y))
    elif part == 'hair': C = mix(C, col['haird'], (.55 * ss(.42, .8, noise(P * [15, 15, 2.2])) + .45 * ss(1.3, .9, z))); C = H.shine(P, C, mix, (255, 250, 220))
    elif part in ('body', 'arm', 'vest'):
        C = mix(C, col['skind'], .45 * ss(.4, .8, noise(P * 6)) * red); C = mix(C, col['furd'], (.6 * ss(.45, .8, noise(P * [22, 22, 7]))) * fur); C = mix(C, col['blackl'], .5 * ss(.3, .9, N[:, 2]) * blk + .3 * ss(.55, .8, noise(P * [24, 24, 9])) * blk)
        if part == 'arm': C = mix(C, col['skin'], ss(.86, .98, z + .05 * noise(P * 16)) * blk)
        if part == 'body': C = mix(C, col['fur'], .95 * ss(.62, .70, noise(np.c_[x * 14 + y * 6, y * 12, z * 11])) * ss(.52, .60, z) * ss(.76, .68, z))
    elif part == 'horn': C = mix(C, col['hornm'], ss(1.80, 1.86, z)); C = mix(C, col['horn'], ss(1.87, 1.93, z))
    elif part == 'club': d = -(y + .085); C = mix(C, col['woodl'], .9 * ss(.50, .68, d + .08 * noise(P * 14))); C = mix(C, col['woodd'], .6 * ss(.45, .75, noise(P * [40, 7, 40])))
    return C


def detail(part, HP, HN, Scales, noise):
    def f(q):
        if part == 'hair': return (*H.strands(q, noise), np.full(len(q), .40))
        if part == 'club': g = noise(q * [70, 9, 70]); return g * .007, .65 + .35 * g, g, np.full(len(q), .75)
        if part in ('vest', 'arm'): g = noise(q * [40, 40, 11]); return g * .006 + noise(q * [100, 100, 26]) * .0015, .72 + .28 * g, .5 * g + .3, np.full(len(q), .62)
        return noise(q * [50, 50, 18]) * .0010 * (part != 'head'), np.ones(len(q)), noise(q * 8), np.full(len(q), .44)
    return f
