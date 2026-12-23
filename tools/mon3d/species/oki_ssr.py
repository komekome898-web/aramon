"""天翔ける鳥将(ケンタウロスのSSR)。鳥の顔の武将。青い小札の鎧に赤い外套、羽の尾を持つ黒馬の体。大きな矛を持つ。"""
import numpy as np
import centaur_v1 as B
import human as H
from sculpt import Part, rot, tuft, feather, smoothstep as ss
from centaur_v1 import MOTION, BONES as CB

NAME = 'oki_ssr'
CRISP = True
EXTRA = {'glow': .30, 'dim': .78, 'bound': 1.75}
PALETTE = {**B.PALETTE, 'skin': (228, 150, 104), 'dark': (228, 150, 104), 'light': (255, 200, 160), 'cream': (240, 176, 160), 'fur': (62, 56, 56), 'furd': (28, 25, 28), 'hoof': (74, 58, 54), 'hair': (38, 36, 42), 'armor': (44, 72, 116), 'armord': (16, 26, 50), 'armorl': (112, 148, 194), 'belt': (92, 98, 116), 'red': (196, 20, 36), 'redd': (104, 6, 20), 'gold': (224, 172, 84), 'goldd': (140, 92, 34), 'pole': (150, 36, 32), 'teal': (44, 116, 116), 'teald': (18, 58, 66), 'white': (252, 248, 240), 'eye': (70, 40, 20)}
SHADE = (.44, .40, .44)
BONES = {**CB, 'cape1': ('bust', (0, -.04, 1.46), (0, .16, 1.26)), 'cape2': ('cape1', (0, .16, 1.26), (0, .46, 1.08))}
BONE_R = {**B.BONE_R, 'cape1': .4, 'cape2': .4}
TEXEL = {**B.TEXEL, 'head': 2.4, 'armor': 1.3, 'cape': .8, 'spear': .8}


def parts():
    P0 = {p.name: p for p in B.parts()}; b, t = P0['horse'], P0['torso']; t.items = [i for i in t.items if i[2] != 'dark']
    a = Part('armor', voxel=.0084, tris=3600); a.soft = .002; a.bones = ['waist', 'bust', 'clav']
    H.stack(a, [(1.49, .150, .125, -.140), (1.42, .240, .185, -.150), (1.33, .262, .212, -.160), (1.22, .236, .204, -.165), (1.10, .192, .184, -.172), (1.00, .190, .188, -.165)], n=18, mat='armor', k=.02)
    H.stack(a, [(1.055, .200, .196, -.170), (1.005, .204, .202, -.168)], n=5, mat='belt', k=.004)
    a.chain([(.11, -.21, 1.47, .030), (.13, -.12, 1.53, .032), (.07, -.05, 1.55, .032), (0, -.04, 1.55, .032)], n=5, k=.012, mat='armor', mirror=True)          # えり
    for dz, x1 in ((0, .455), (-.055, .425)):                                                    # 反り返った肩当て(2枚重ね)
        for u in np.linspace(0, 1, 34): a.ball((.17 + (x1 - .17) * u, -.135, 1.500 + dz + .10 * u * (1 - u) - .050 * u + .075 * max(u - .72, 0)), (.026, np.interp(u, [0, .45, .8, 1], [.095, .140, .105, .012]), .022), k=.016, mat='armor', mirror=True)
    s = Part('panels', voxel=.0084, tris=1900, bone='waist'); s.soft = .002                                                                            # 草ずり
    for x, y, rz, w, l, ry in ((0, -.385, 0, .078, .42, 0), (.165, -.350, 24, .080, .37, -11), (.268, -.215, 72, .092, .34, -13)): R = rot(0, ry, 0) @ rot(-7, 0, rz) if x else rot(-5, 0, 0); s.box((x, y, .985 - l * .5), (w, .014, l * .5), R, round=.012, k=.004, mat='armor', mirror=x > 0)
    w = Part('bracer', voxel=.0070, tris=760, bone='fore'); w.soft = .002; w.chain([(.394, -.130, 1.055, .062), (.434, -.192, .915, .050)], k=.004, mat='armor', mirror=True); [w.chain([(.394 + .040 * f, -.130 - .062 * f, 1.055 - .14 * f, .070 - .012 * f), (.397 + .040 * f, -.134 - .062 * f, 1.043 - .14 * f, .070 - .012 * f)], n=2, k=.003, mat='armor', mirror=True) for f in (0, 1)]
    h = Part('head', voxel=.0060, tris=1500, bone='head'); h.soft = .002; h.ball((0, -.195, 1.700), (.128, .128, .148), k=.02); h.ball((.080, -.235, 1.650), (.058, .070, .060), k=.03, mirror=True); h.ball((.130, -.17, 1.675), (.018, .032, .040), k=.008, mirror=True)
    h.chain([(.010, -.322, 1.730, .016), (.060, -.312, 1.745, .022), (.115, -.255, 1.785, .012)], k=.012, mirror=True); h.ball((.058, -.312, 1.705), (.038, .026, .022), rot(0, -10, 14), k=.008, cut=True, mirror=True)
    k = Part('beak', voxel=.0050, tris=420, bone='head'); k.soft = .002; k.chain([(0, -.265, 1.690, .046), (0, -.340, 1.668, .042), (0, -.396, 1.620, .025), (0, -.408, 1.560, .003)], n=5, k=.012, mat='cream'); k.ball((.018, -.366, 1.672), (.007, .010, .005), k=.003, cut=True, mat='redd', mirror=True); j = Part('lower', voxel=.0050, tris=160, bone='jaw'); j.chain([(0, -.27, 1.615, .036), (0, -.335, 1.598, .026), (0, -.370, 1.585, .006)], k=.01, mat='cream')
    e = Part('eyes', voxel=.0040, tris=200, bone='head'); e.ball((.058, -.292, 1.704), (.036, .028, .020), rot(0, -10, 14), k=.001, mat='white', mirror=True)
    r = Part('hair', voxel=.0066, tris=1300, bone='head'); r.soft = .002; r.ball((0, -.172, 1.735), (.138, .140, .130), k=.01, mat='hair'); r.ball((0, -.345, 1.66), (.120, .150, .125), k=.01, cut=True, mat='hair'); r.ball((0, -.17, 1.880), (.055, .055, .045), k=.02, mat='hair'); r.box((0, -.17, 1.955), (.052, .034, .032), round=.008, k=.003, mat='armor'); r.box((0, -.17, 1.995), (.070, .024, .014), round=.006, k=.003, mat='armor')
    for x, y, z, d, l, q in ((0, -.315, 1.575, (0, -.25, -1), .22, .026), (.035, -.300, 1.585, (.10, -.2, -1), .19, .024), (.085, -.275, 1.625, (.15, -.2, -1), .30, .020), (.105, -.245, 1.65, (.20, -.1, -1), .20, .018)): tuft(r, (x, y, z), d, l, q, bend=(0, -.1, 0), k=.010, mat='hair', mirror=x > 0)
    for z in (1.76, 1.70): tuft(r, (.125, -.13, z), (.8, .5, .5), .10, .026, k=.01, mat='hair', mirror=True)
    s2 = Part('spear', voxel=.0072, tris=1300, bone='tool', only='R'); s2.soft = .002; X, Y = .465, -.255; s2.cone((X, Y, .04), (X, Y, 1.62), .0175, .0175, k=.002, mat='pole'); s2.cone((X, Y, .10), (X, Y, -.02), .024, .002, k=.003, mat='gold'); s2.chain([(X, Y, 1.58, .022), (X, Y, 1.64, .036), (X, Y, 1.70, .026)], n=3, k=.006, mat='gold')
    ln = np.array([(-.255, 1.72, .040), (-.285, 1.86, .066), (-.300, 2.00, .066), (-.285, 2.14, .046), (-.240, 2.28, .003)]); v = np.array([np.interp(np.linspace(0, 4, 22), range(5), ln[:, i]) for i in range(3)]).T
    for y, z, q in v: s2.ball((X, y, z), (max(q * .22, .005), max(q, .005), .030), k=.010, mat='gold')
    s2.chain([(X, -.225, 1.76, .020), (X, -.165, 1.80, .016), (X, -.140, 1.90, .002)], k=.006, mat='gold'); s2.chain([(X, -.31, 1.78, .018), (X, -.365, 1.80, .012), (X, -.385, 1.86, .002)], k=.006, mat='gold')
    f = Part('capetop', voxel=.0090, tris=800, bone='bust'); f.soft = .003; f.chain([(.115, -.235, 1.475, .030), (.185, -.13, 1.515, .042), (.12, -.02, 1.52, .046), (0, .01, 1.51, .048)], n=6, k=.02, mat='red', mirror=True)
    return [b, t, a, s, w, h, k, j, e, r, s2, f]


def sheets():
    out = []; C = [[(0, -.01, 1.50), (0, .17, 1.27), (0, .40, 1.14), (0, .60, 1.12)], [(.10, -.02, 1.51), (.17, .13, 1.32), (.25, .36, 1.13), (.30, .58, 1.03)], [(.17, -.06, 1.51), (.33, .08, 1.30), (.48, .28, 1.14), (.60, .48, 1.05)], [(.21, -.13, 1.49), (.42, .00, 1.26), (.62, .14, 1.06), (.80, .30, .92)]]
    for i in range(3): out.append(dict(name='cape', a=C[i], b=C[i + 1], top=None, scallop=.05, sag=-.05 if i % 2 else .05, res=(6, 9), out='red', inn='redd', facing=(0, .5, 1), bones=['bust', 'cape1', 'cape2']))
    for x, y, ln, dx, w in ((0, .80, .74, 0, .085), (.04, .79, .62, .16, .070), (.07, .77, .50, .32, .065), (.03, .82, .42, .10, .060), (.09, .76, .38, .55, .055)):
        d = np.array([dx, .30, -1.0]); d /= np.linalg.norm(d); f = feather((x, y, .98), d, np.cross(d, [0, 1, .2]), ln, w)
        if x == 0: f['a'] = [(0, q[1], q[2]) for q in f['a']]; f['b'] = [(abs(q[0]), q[1], q[2]) for q in f['b']]
        out.append(dict(name='tailfeather', sag=.03, res=(3, 7), out='teal', inn='teal', facing=(0, 1, .3), bones=['tail1', 'tail2', 'tail3'], **f))
    for z, l in ((1.02, .20), (.97, .16)): d = np.array([.35, .8, .55]); d /= np.linalg.norm(d); out.append(dict(name='armfeather', sag=.01, res=(3, 5), out='teal', inn='teal', facing=(1, 0, 0), bone='fore', **feather((.42, -.10, z), d, np.cross(d, [1, 0, 0]), l, .040)))
    return out


def displace(part, P, N): return np.zeros(len(P))


def lame(P, a, C, mix, col, noise, w=.052, h=.040):
    """小札: 横の段と縦の綴じ目"""
    z = P[:, 2] / h; r = np.floor(z); u = a / w + .5 * (r % 2); C = mix(C, col['armorl'], .55 * ss(.55, .95, z % 1) + .3 * ss(.6, .75, noise(P * 14))); C = mix(C, col['armord'], .9 * ss(.14, .06, z % 1) + .75 * ss(.07, .03, np.abs(u % 1 - .5)) * 1.); return mix(C, col['gold'], .8 * ss(.10, .06, np.hypot((u % 1 - .5) * .9, z % 1 - .42)))


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'horse': h = C[:, 0] - C[:, 2] > .05; f = noise(P * [30, 30, 11]); C = mix(C, col['furd'], .75 * ss(.50, .60, f) + .4 * ss(.2, -.8, N[:, 2])); return mix(C, k((104, 92, 88)), .5 * ss(.42, .34, f) * ss(-.1, .7, N[:, 2]))
    if part == 'torso':
        C = mix(C, k((176, 92, 62)), .55 * ss(.52, .60, noise(P * [8, 8, 6])) + .35 * ss(.1, -.7, N[:, 2])); C = mix(C, col['light'], .5 * ss(.42, .35, noise(P * [8, 8, 6]))); w = P * 13 + 1.6 * np.c_[noise(P * 9), noise(P * 9 + 4), noise(P * 9 + 8)]; return mix(C, k((66, 44, 46)), .8 * ss(.035, .020, np.abs(noise(w) - .5)) * (x > .26) * (z > 1.07) * (z < 1.40))      # 腕の墨の模様
    if part == 'head': C = mix(C, k((196, 104, 74)), .5 * ss(.52, .62, noise(P * 11)) + .3 * ss(.1, -.7, N[:, 2])); C = mix(C, k((30, 24, 26)), ss(.0085, .006, np.abs(z - 1.752 - .45 * (x - .06))) * ss(.055, .048, np.abs(x - .062)) * (y < -.2)); return C
    if part == 'eyes': d = np.hypot(x - .054, z - 1.701); C = mix(C, col['eye'], ss(.0135, .0115, d)); C = mix(C, k((10, 8, 8)), ss(.0065, .005, d)); C = mix(C, np.ones(3), ss(.0040, .0028, np.hypot(x - .058, z - 1.706))); return mix(C, k((20, 14, 16)), ss(.010, .014, z - 1.704 - .2 * (x - .054)))
    if part in ('beak', 'lower'): return mix(C, k((206, 120, 112)), .7 * ss(.52, .62, noise(P * [30, 30, 12])) + .3 * ss(.1, -.8, N[:, 2]))
    if part == 'hair': bl = C[:, 2] > .4; f = noise(P * [50, 50, 7]); return np.where(bl[:, None], C, mix(mix(C, k((16, 15, 19)), .7 * ss(.52, .6, f)), k((84, 82, 92)), .35 * ss(.40, .34, f)))
    if part in ('armor', 'panels', 'bracer'):
        bl = np.linalg.norm(C - col['belt'], axis=1) < .12; a = np.arctan2(P[:, 0], -(y + .16)) * .19 if part == 'armor' else P[:, 0] * .8 - y * .8; o = lame(P, a, C, mix, col, noise, *((.052, .040) if part != 'panels' else (.040, .046))) if part != 'bracer' else mix(C, col['armorl'], .6 * ss(.4, .9, N[:, 2]) + .3 * ss(.6, .7, noise(P * 14)))
        if part == 'armor': sh = (x > .235) | (z > 1.47); o = np.where(sh[:, None], mix(mix(C, col['armorl'], .55 * ss(.5, .95, N[:, 2]) + .3 * ss(.58, .7, noise(P * 14))), col['armorl'], .9 * ss(.012, .008, np.hypot((x * 14) % 1 - .5, (y * 14) % 1 - .5) / 14 - .000)), o)
        return np.where(bl[:, None], mix(C, k((168, 176, 196)), .7 * ss(.4, .9, N[:, 2])), o)
    if part == 'spear': g = C[:, 0] > .75; C = mix(C, col['goldd'], (.7 * ss(.035, .02, np.abs(noise(P * [30, 30, 22]) - .5)) + .3 * ss(.1, -.7, N[:, 2])) * g); C = mix(C, k((255, 236, 180)), .8 * ss(-.300, -.345, y + .02 * np.sin(z * 9)) * g * (z > 1.8)); return mix(C, k((84, 12, 14)), .7 * (np.sin(z * 150 + np.arctan2(y + .255, P[:, 0]) * 2) > .3) * ~g)
    if part == 'capetop': return mix(C, col['redd'], .7 * ss(.50, .60, noise(P * [14, 14, 14])))
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'armor': .34, 'panels': .34, 'bracer': .3, 'spear': .34, 'eyes': .1, 'horse': .7}.get(part, .62); f = {'horse': [30, 30, 11], 'hair': [50, 50, 7]}.get(part)
    return lambda q: (noise(q * f) * .004 if f else np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), r))


def paint_sheet(name, side, P, UV, base, noise):
    col, mix = H.mixer(PALETTE); u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; c = np.tile(base, (len(P), 1))
    if name == 'cape': f = noise(np.c_[u * 3.5 + np.floor(P[:, 0] * 0), v * 1.1, P[:, 0] * 7]); c = mix(c, col['redd'], .75 * ss(.52, .62, f)); c = mix(c, np.array([240, 60, 66]) / 255, .6 * ss(.42, .34, f)); return c, lambda q: noise(q * [16, 16, 8]) * .010, np.full(len(P), .7)
    b = .5 + .5 * np.sin(v * 44 + m * 9); c = mix(c, col['teald'], .55 * b * ss(.1, .6, m) + .5 * ss(.6, 1, v)); return mix(c, np.array([140, 206, 196]) / 255, .8 * ss(.09, .04, m)), lambda q: noise(q * 60) * .0014, np.full(len(P), .5)
