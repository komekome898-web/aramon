"""イブリース(アークのSSR)。眠る羊の悪魔。白い毛に紫の顔、頭上に紫の輪と道化の玉、背中に大きな月の玉。"""
import numpy as np
from sculpt import Part, rot, tuft, feather, smoothstep as ss
from ark_v1 import MOTION, BONES as AB, BONE_R

NAME = 'iblees_ssr'
PALETTE = {'skin': (250, 246, 252), 'shade': (196, 184, 224), 'purple': (150, 96, 216), 'purpled': (104, 58, 170), 'dark': (52, 44, 66), 'horn': (178, 142, 112), 'hornd': (116, 84, 66), 'halo': (156, 78, 214), 'plate': (246, 246, 255), 'moon': (226, 220, 244),
           'lash': (250, 238, 178), 'gold': (244, 208, 84), 'sky': (128, 208, 240), 'red': (226, 44, 52), 'wing': (54, 44, 96), 'wingt': (122, 22, 220)}
SHADE = (.62, .52, .74)
BONES = {**AB, 'wingAL': ('chest', (.16, .29, .86), (.36, .34, .70)), 'wingBL': ('wingAL', (.36, .34, .70), (.52, .36, .50)), 'wing1L': ('wingBL', (.52, .36, .50), (.72, .37, .20))}
TEXEL = {'head': 1.5, 'clown': 1.5, 'halo': .7, 'moon': .7, 'plate': 1.6}

HEAD = ((0, -.02, .98), 1.13); BONE_XF = {'head': HEAD}


def parts():
    b = Part('body', voxel=.0095, tris=2600); b.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']; b.soft = .006
    b.ball((0, .02, .47), (.385, .330, .340), k=.05); b.ball((0, .02, .76), (.340, .290, .260), k=.10)
    b.cone((.185, -.01, .26), (.20, -.06, .09), .135, .115, k=.03, mat='dark', mirror=True); b.ball((.205, -.11, .070), (.115, .150, .070), k=.03, mat='dark', mirror=True); b.box((.205, -.27, .06), (.006, .05, .05), k=.012, cut=True, mat='dark', mirror=True)
    b.chain([(.26, .0, .82, .10), (.40, -.03, .72, .115)], k=.04, mat='purple', mirror=True); b.chain([(.43, -.05, .68, .12), (.52, -.10, .56, .135), (.56, -.13, .49, .120)], k=.03, mat='dark', mirror=True); b.box((.555, -.25, .46), (.007, .06, .06), rot(0, 15, 0), k=.012, cut=True, mat='dark', mirror=True)
    rng = np.random.default_rng(2)
    for r, z, q, n, l in ((.29, .93, .10, 7, .15), (.33, .82, .10, 7, .15), (.37, .27, .10, 8, .12)):          # えり巻きと、すその毛
        for i in range(n):
            a = np.radians(-90 + (i + .5) * 180 / n + rng.uniform(-5, 5)); c, s = np.cos(a), np.sin(a); tuft(b, (r * c, .02 + r * .86 * s, z), (c * .8, s * .8, -.75), l * rng.uniform(.85, 1.2), q, bend=(0, 0, .1), k=.022, mirror=True)
    pl = Part('plate', voxel=.0065, tris=500, bone='spine'); pl.ball((0, -.285, .505), (.292, .110, .188), rot(-6, 0, 0), k=.02, mat='purpled'); pl.ball((0, -.310, .510), (.275, .112, .172), rot(-6, 0, 0), k=.006, mat='plate')
    h = Part('head', voxel=.0070, tris=3400, bone='head'); h.soft = .005
    h.ball((0, -.055, 1.195), (.335, .285, .245), k=.03, mat='purple'); h.ball((0, -.290, 1.130), (.215, .085, .100), k=.05, mat='purple'); h.ball((0, -.352, 1.205), (.078, .050, .066), k=.03, mat='purple'); h.ball((0, -.402, 1.215), (.020, .016, .011), k=.004, cut=True, mat='dark')
    h.chain([(.30, -.03, 1.235, .055), (.42, -.03, 1.265, .075), (.52, -.01, 1.270, .055), (.585, .0, 1.250, .012)], k=.03, mat='purple', mirror=True); h.ball((.44, -.095, 1.265), (.10, .035, .035), rot(0, -6, 0), k=.02, cut=True, mat='purpled', mirror=True)
    for z, d in ((1.12, .075), (1.06, .065)): h.cone((.30, -.08, z), (.37 + d, -.08, z - .02), .045, .004, k=.02, mat='purple', mirror=True)
    h.ball((0, .045, 1.370), (.385, .325, .285), k=.02); h.ball((0, .10, 1.16), (.335, .255, .25), k=.05)
    for x, y, z, d, l, q in ((.0, -.23, 1.50, (.05, -.5, -1), .23, .085), (.085, -.23, 1.50, (.25, -.45, -1), .23, .080), (.17, -.19, 1.48, (.5, -.35, -1), .20, .075), (.24, -.14, 1.44, (.8, -.3, -.9), .16, .07), (.34, .05, 1.38, (1, .0, -.6), .14, .08), (.33, .12, 1.18, (1, .2, -.7), .16, .08), (.20, .28, 1.12, (.5, .7, -.8), .17, .09)):
        tuft(h, (x, y, z), d, l, q, bend=(.1, 0, .1), k=.020, mirror=x > 0)
    c = np.array([.335, -.135, 1.475]); o = Part('horns', voxel=.0065, tris=900, bone='head')                                    # 巻いた角
    pts = []
    for i in range(15):
        t = i / 14; a = np.radians(120 - 400 * t); r = .150 * (1 - .60 * t); pts.append((c[0] + r * np.cos(a) + .02 * t, c[1] - .06 - .10 * t + .05 * abs(np.cos(a)), c[2] + r * np.sin(a) - .02, .078 * (1 - .72 * t)))
    o.chain(pts, n=2, k=.006, mat='horn', mirror=True)
    l = Part('halo', voxel=.0065, tris=420, bone='crest1')
    for i in range(16):
        a, e = np.pi * i / 16 - np.pi / 2, np.pi * (i + 1) / 16 - np.pi / 2; l.cone((.165 * np.cos(a), .165 * np.sin(a), 1.830), (.165 * np.cos(e), .165 * np.sin(e), 1.830), .030, .030, k=.01, mat='halo', mirror=True)
    k = Part('clown', voxel=.0050, tris=420, bone='crest2'); k.ball((0, .0, 2.045), (.122, .118, .122), k=.004, mat='plate'); k.ball((0, -.120, 2.050), (.026, .024, .026), k=.004, mat='red')
    m = Part('moon', voxel=.0110, tris=1300, bone='spine'); m.ball((0, .600, .660), (.375, .350, .375), k=.01, mat='moon')
    for i in range(70):                # 月のこぶ
        z = 1 - 2 * (i + .5) / 70; a = i * 2.39996; q = np.sqrt(1 - z * z); d = np.array([q * np.cos(a), q * np.sin(a), z])
        if d[0] > -.05 and d[1] > -.5: m.ball(np.array([0, .600, .660]) + d * [.370, .345, .370], np.full(3, .030 + .016 * ((i * 7) % 5) / 4), k=.018, mat='moon', mirror=d[0] > .02)
    for p in (h, o): p.xf = HEAD
    return [b, pl, h, o, l, k, m]


def sheets():
    out = []; arm = np.array([(.14, .27, .88), (.27, .32, .80), (.40, .35, .66), (.52, .36, .50), (.62, .36, .32)])
    for i in range(9):
        t = i / 8; p = np.array([np.interp(t * 4, range(5), arm[:, j]) for j in range(3)]) + [0, .012 * (i % 2), 0]; a = np.radians(np.interp(t, [0, .5, 1], [-88, -74, -54])); ln = np.interp(t, [0, .4, .8, 1], [.44, .60, .56, .44]); d = (np.cos(a), .03, np.sin(a))
        out.append(dict(name='wing', sag=.03, res=(4, 7), out='wing', inn='wing', facing=(0, 1, 0), bone='wingA' if t < .35 else 'wingB' if t < .75 else 'wing1', **feather(p, d, np.cross(d, [0, 1, 0]), ln, .135, tip=.6)))
    for i in range(6):
        t = i / 5; p = np.array([np.interp(t * 4, range(5), arm[:, j]) for j in range(3)]) + [0, .035, .02]; a = np.radians(np.interp(t, [0, 1], [-84, -58])); d = (np.cos(a), .03, np.sin(a))
        out.append(dict(name='cov', sag=.02, res=(4, 5), out='wing', inn='wing', facing=(0, 1, 0), bone='wingA' if t < .35 else 'wingB' if t < .75 else 'wing1', **feather(p, d, np.cross(d, [0, 1, 0]), .34, .130, tip=.7)))
    return out


def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; w = C.min(1) > .80
    if part in ('body', 'head'): C = mix(C, col['shade'], (.45 * ss(.45, .75, noise(P * 7)) + .5 * ss(.1, .9, -N[:, 2])) * w)
    if part == 'head':
        pu = (C[:, 2] - C[:, 1] > .25); m = ss(1.03, .97, np.hypot((x - .115) / .195, (z - 1.165 + .10 * (x - .1)) / .150)) * (1 - ss(1.06, 1.0, np.hypot(x / .090, (z - 1.225) / .088))) * ss(-.10, -.16, y); C = mix(C, col['dark'], m * pu)
        u = x - .170; line = np.minimum(np.abs(z - (1.232 - 1.6 * u * u + .06 * u)) + 9 * (np.abs(u) > .060), np.minimum(*[np.abs((u - a) + (z - 1.215) * .5) + 9 * (np.abs(z - 1.214) > .015) for a in (.022, .046)])); C = mix(C, col['lash'], ss(.0120, .0085, line) * (y < -.1) * pu)
        C = mix(C, np.array([30, 24, 42]) / 255, ss(.006, .003, np.abs(z - (1.078 + .28 * x * x))) * ss(.16, .15, x) * (y < -.15) * pu)
    if part == 'plate':
        f = (C.min(1) > .8) * (y < -.2); a = np.hypot((x - .135) / .064, (z - .515) / .055); C = mix(C, col['gold'], ss(.24, .16, np.abs(a - 1)) * (z > .522) * f)
        q = z - (.412 + 1.15 * x * x); C = mix(C, col['sky'], ss(.021, .017, np.abs(q)) * ss(.215, .205, x) * f)
    if part == 'clown':
        z = z - .065
        f = (y < 0) * 1.; q = z - (1.930 + 2.6 * x * x); r = (C[:, 1] < .5); C = mix(C, col['red'], ss(.013, .010, np.abs(q)) * ss(.070, .066, x) * f * ~r); C = mix(C, col['gold'], ss(.006, .004, np.abs(np.hypot(x - .050, z - 2.005) - .022)) * (z > 2.008) * f); C = mix(C, col['sky'], ss(.012, .008, np.hypot(P[:, 0] - .062, (z - 2.048) * .7)) * f)
    if part == 'horns': C = mix(C, col['hornd'], .75 * ss(.35, .05, np.abs(np.sin(np.arctan2(z - 1.455, x - .335) * 7))) + .3 * ss(.0, .8, -N[:, 2]))
    if part == 'moon': C = mix(C, col['shade'], .5 * ss(.1, .8, -N[:, 2]) + .25 * noise(P * 5))
    return C


def detail(part, HP, HN, Scales, noise):
    if part in ('body', 'head'):          # 羊毛のうずと、つるりとした肌
        return lambda q: (noise(q * 17) * .010 * wool(part, q) + noise(q * 60) * .0012, .75 + .25 * noise(q * 17), noise(q * 12), np.full(len(q), .72))
    return lambda q: (noise(q * 40) * .0010, np.ones(len(q)), noise(q * 9), np.full(len(q), .42))


def wool(part, q):
    x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    return ss(.02, .06, np.linalg.norm((np.c_[x, y, z] - [0, -.055, 1.17]) / [.36, .30, .25], axis=1) - .98) * ss(.40, .36, x) if part == 'head' else ss(.40, .34, x) * ss(.18, .24, z)


def paint_sheet(name, side, P, UV, base, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; c = np.tile(col['wing'], (len(P), 1)); t = ss(.35, .55, v + .10 * (noise(P * 9) - .5) - .1 * m)
    c = mix(c, col['wingt'], (.9 if side == 'out' else .12) * t * (name == 'wing')); c = c + (col['dark'] - c) * (.7 if side == 'in' else 0)
    return mix(c, np.array([160, 120, 230]) / 255, .3 * ss(.08, .03, m)), lambda q: noise(q * 40) * .0014, np.full(len(P), .5)
