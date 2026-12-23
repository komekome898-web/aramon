"""白髪の人形師(ジョーカーのSSR)。裏が赤い紫の長衣に白いひだ飾り。真っ白な仮面、弧を描いて流れる白い髪。大きな爪の手がついた木の杖を持つ。
仮面のほおの紋と三日月の額飾りは、このゲームだけの形。"""
import numpy as np
import joker_v1 as B
import human as H
from sculpt import Part, rot, spline, smoothstep as ss
from joker_v1 import MOTION, BONES as JB, BONE_R as JR, displace, sheets, detail as _d

NAME = 'joker_ssr'
CRISP = True
EXTRA = {'glow': .30, 'dim': .78, 'bound': 1.9}
PALETTE = B.PALETTE
PALETTE.update({'skin': (54, 26, 116), 'dark': (22, 12, 52), 'light': (108, 66, 190), 'red': (206, 20, 44), 'redd': (104, 8, 30), 'gold': (206, 20, 44), 'goldd': (104, 8, 30), 'face': (246, 246, 252), 'glove': (246, 246, 252), 'white': (246, 246, 252), 'whited': (172, 176, 212), 'hair': (238, 240, 250), 'haird': (156, 164, 206), 'silver': (196, 200, 220), 'wood': (214, 162, 92), 'woodd': (132, 84, 42), 'claw': (36, 24, 22), 'black': (28, 18, 40)})
SHADE = (.44, .42, .56)
BONES = {**JB, 'hair1': ('head', (0, .10, 1.82), (0, .36, 1.70)), 'hair2': ('hair1', (0, .36, 1.70), (0, .52, 1.05))}
BONE_R = {**JR, 'hair1': .3, 'hair2': .4}
TEXEL = {**B.TEXEL, 'hair': .8, 'staff': 1.0}
ARCS = [([(.05, .02, 1.84), (.14, .06, 2.06), (.32, .14, 2.16), (.52, .22, 2.04), (.64, .26, 1.74), (.66, .26, 1.42), (.78, .24, 1.16)], .105), ([(.08, .05, 1.80), (.22, .18, 1.96), (.40, .30, 1.92), (.52, .38, 1.66), (.50, .42, 1.32), (.44, .42, 1.02), (.54, .40, .76)], .100), ([(.06, .05, 1.83), (.18, .10, 1.98), (.36, .18, 1.98), (.48, .24, 1.78), (.52, .26, 1.50), (.46, .28, 1.28), (.54, .28, 1.08)], .085), ([(.03, .09, 1.84), (.08, .28, 2.08), (.16, .46, 2.02), (.22, .56, 1.70), (.18, .60, 1.32), (.10, .60, .96), (.18, .60, .66)], .110)]


def parts():
    o = [p for p in B.parts() if p.name not in ('scythe', 'collar', 'gem')]; b = next(p for p in o if p.name == 'robe'); b.items = [i for i in b.items if not (i[3] and i[2] == 'gold')]; b.cone((0, -.36, .74), (0, -.62, .0), .012, .22, k=.010, cut=True, mat='red'); e = next(p for p in o if p.name == 'head'); e.items = [i for i in e.items if i[2] != 'gem']; e.cone((0, -.155, 1.655), (0, -.180, 1.635), .018, .010, k=.014, mat='face')
    e.chain([(0, -.150, 1.800, .013), (.07, -.125, 1.806, .013), (.13, -.055, 1.815, .013), (.155, .05, 1.82, .013)], k=.004, mat='silver', mirror=True)
    for a in np.linspace(-200, 20, 26): t = np.radians(a); w = .017 * max(1 - abs((a + 90) / 112) ** 1.6, .1); e.ball((.046 * np.cos(t), -.160, 1.838 + .046 * np.sin(t)), (w, .010, w), k=.003, mat='silver')             # 額の三日月
    w = Part('cowl', voxel=.0092, tris=1900, bone='chest'); w.soft = .003                                                                     # 首と肩に巻いた布。深いえりの内側は赤
    for z, q, r, a in ((1.36, .285, .070, 0), (1.42, .225, .066, 1.5), (1.475, .180, .056, 3)): w.chain([(q * np.cos(t), .015 + q * .74 * np.sin(t), z + .022 * np.sin(2 * t + a) - .05 * max(-np.sin(t), 0), r) for t in np.linspace(0, 2 * np.pi, 17)], n=2, k=.018, mat='skin')
    w.cone((0, .05, 1.47), (0, .10, 1.66), .165, .225, k=.012, mat='skin'); w.cone((0, .035, 1.44), (0, .065, 1.70), .140, .212, k=.004, cut=True, mat='red'); w.box((0, -.17, 1.64), (.30, .17, .13), rot(18), k=.010, cut=True, mat='red')
    fs = []                                                                                        # 腰から斜めに落ちる白いひだ
    for side, line, dx in ((True, [(-.02, -.262, 1.00), (.10, -.262, .93), (.22, -.235, .82), (.33, -.190, .66)], -.25), ('R', [(-.02, -.262, 1.00), (.10, -.245, 1.04), (.20, -.160, 1.08), (.25, -.04, 1.10)], .25)):
        f = Part('frill' + ('' if side is True else 'R'), voxel=.0078, tris=800, only=side); f.soft = .002; f.bones = ['spine', 'hips']; fs.append(f)
        for i, p in enumerate(spline(np.array(line, float), 8)[:, :3]): s = np.sin(i * 1.45); d = np.array([dx, -.14, -1.]) * (.115 + .03 * s); f.chain([(*(p + [0, .015, .03]), .022), (*(p + d * .5 + [0, -.016 * s, 0]), .022), (*(p + d + [0, -.040 * s, 0]), .020)], n=3, k=.010, mat='white')
    r = Part('hair', voxel=.0105, tris=3800); r.soft = .002; r.bones = ['head', 'hair1', 'hair2']; r.ball((0, .05, 1.80), (.140, .130, .085), k=.03, mat='hair')
    for q, wd in ARCS:
        q = spline(np.array(q, float), 8); n = len(q) - 1; pr = lambda t: wd * min(.42 + 1.6 * t, 1) * (1 if t < .40 else max(np.cos(np.pi / 2 * (t - .40) / .60), 0) ** .9)
        for i in range(n): a, b = q[i], q[i + 1]; r.chain([(*a, max(pr(i / n) * .40, .004)), (*b, max(pr((i + 1) / n) * .40, .003))], n=1, k=.012, mat='hair', mirror=True); c = (a + b) / 2; v = np.array([0, 1., 0]) if abs((b - a)[1]) < .8 * np.linalg.norm(b - a) else np.array([1., 0, 0]); s = pr((i + .5) / n) * .62; [r.cone(a + v * k, b + v * k, max(s * .52, .003), max(s * .50, .003), k=.014, mat='hair', mirror=True) for k in (-s * .75, s * .75)]
    X, Y = .685, -.135; y = Part('staff', voxel=.0074, tris=2700, bone='tool', only='R'); y.soft = .0015                                                                                     # 木の腕の杖。上は大きな手、下は小さな爪
    y.chain([(X, Y, .22, .050), (X, Y, .40, .034), (X, Y, .72, .026), (X, Y, 1.00, .034), (X, Y, 1.34, .046), (X, Y, 1.52, .040)], k=.01, mat='wood')
    for z, s in ((.34, .045), (.92, .040), (1.12, .046), (1.50, .054)): y.cone((X, Y, z), (X, Y, z + .022), s, s, k=.003, mat='woodd')
    y.ball((X, Y, 1.66), (.105, .050, .125), k=.03, mat='wood')
    for i, (dx, tx, l) in enumerate(((-.082, -.20, .30), (-.030, -.075, .39), (.026, .055, .40), (.080, .18, .33))):
        p = np.array([X + dx, Y, 1.74]); q = p + [tx * .45, -.01, l * .45]; s = p + [tx * .9, -.06, l * .72]; t = p + [tx * 1.05, -.20, l * 1.02]; y.cone(p, q, .030, .024, k=.008, mat='wood'); y.ball(q, (.030,) * 3, k=.004, mat='woodd'); y.cone(q, s, .025, .021, k=.003, mat='wood'); y.chain([(*s, .024), (*((s + t) / 2 + [0, .0, .035]), .020), (*t, .001)], n=4, k=.003, mat='claw')
    y.chain([(X - .08, Y, 1.62, .034), (X - .17, Y - .03, 1.70, .026), (X - .22, Y - .05, 1.78, .022)], k=.006, mat='wood'); y.chain([(X - .22, Y - .05, 1.78, .024), (X - .25, Y - .09, 1.86, .018), (X - .24, Y - .18, 1.92, .001)], n=4, k=.003, mat='claw')
    for dx in (-.045, 0, .045): y.chain([(X + dx * .6, Y, .22, .024), (X + dx * 1.4, Y - .015, .12, .022), (X + dx * 1.7, Y - .05, .02, .001)], n=4, k=.003, mat='claw')
    return o + [w, r, y] + fs


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); k = lambda c: np.array(c) / 255; x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; up, dn = ss(.35, .9, N[:, 2]), ss(0, -.8, N[:, 2])
    if part in ('robe', 'sleeve', 'cowl', 'under'):
        g = C[:, 2] > C[:, 0]; q = P * ([26, 26, 1.6] if part != 'cowl' else [8, 8, 34]); C = mix(C, col['dark'], (.70 * ss(.30, .72, noise(q)) + .35 * dn) * g); C = mix(C, col['light'], .45 * ss(.56, .80, noise(q * 1.3 + 4)) * g + .25 * up * g); return mix(C, col['redd'], .7 * ss(.46, .62, noise(P * [10, 10, 2])) * ~g)
    if part == 'head':
        f = (y < -.03) & (C.min(1) > .8); C = mix(C, col['whited'], .5 * ss(.10, .14, x) * f); u = (x - .060) / .036; zc = 1.700 + .30 * (x - .060); C = mix(C, col['black'], ss(1.05, .95, np.hypot(u, (z - zc) / .0100)) * f); C = mix(C, k((236, 24, 40)), ss(.0080, .006, np.hypot(x - .058, z - 1.699)) * ss(1.0, .9, np.hypot(u, (z - zc) / .0095)) * f)
        C = mix(C, col['black'], ss(.0036, .0022, np.abs(z - 1.732 - .42 * (x - .06))) * ss(.040, .034, np.abs(x - .064)) * f); C = mix(C, col['skin'], ss(.0070 * (1 - ((z - 1.640) / .040) ** 2).clip(0) + 2e-4, 0, np.abs(x - .078 + .25 * (z - 1.64))) * f); C = mix(C, k((150, 40, 90)), ss(.0030, .0018, np.abs(z - 1.578 + .8 * x ** 2)) * ss(.032, .028, x) * f); return mix(C, col['haird'], .5 * up * (np.linalg.norm(C - col['silver'], axis=1) < .05) * 0)
    if part == 'hair': g = noise(P * [26, 26, 26] * np.array([1, 1, .35])); C = mix(C, col['haird'], .30 * ss(.50, .66, g) + .75 * dn); return mix(C, np.ones(3), .6 * up)
    if part.startswith('frill'): return mix(C, col['whited'], .6 * ss(.2, -.6, N[:, 2]) + .5 * ss(.5, .65, noise(P * [30, 30, 5])))
    if part == 'staff': w = np.linalg.norm(C - col['wood'], axis=1) < .12; C = mix(C, col['woodd'], .7 * ss(.50, .62, noise(P * [50, 50, 5])) * w); C = mix(C, k((250, 214, 150)), .35 * up * w); return mix(C, k((120, 90, 80)), .4 * up * (C.max(1) < .2))
    return C


def detail(part, HP, HN, Scales, noise): return (lambda q: (noise(q * [40, 40, 9]) * .003, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), {'hair': .55, 'staff': .5}.get(part, .8)))) if part in ('hair', 'staff', 'frill', 'frillR', 'cowl') else _d(part, HP, HN, Scales, noise)
