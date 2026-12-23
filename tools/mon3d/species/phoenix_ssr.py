"""フェニックス(ヒノトリのSSR)。氷のように青白い鳥。水晶のとさか、赤紫のくちばし、桃色で縁取られた3本の尾。"""
import numpy as np
import phoenix_v1 as B
from sculpt import Part, feather, rot, tuft, smoothstep as ss
from phoenix_v1 import MOTION, BONES, displace, detail as _detail

NAME = 'phoenix_ssr'
EXTRA = {'glow': .16, 'bound': 2.15}
PALETTE = B.PALETTE
PALETTE.update({'skin': (124, 206, 252), 'deep': (78, 168, 234), 'gold': (214, 244, 255), 'pale': (252, 255, 255), 'beak': (216, 66, 190), 'beakd': (136, 26, 128), 'leg': (116, 92, 68), 'claw': (140, 40, 138), 'eye': (250, 128, 222),
                'black': (70, 34, 92), 'mouth': (120, 20, 90), 'fo': (110, 204, 252), 'fi': (206, 242, 255), 'ice': (218, 246, 255), 'crest': (250, 150, 220), 'edge': (246, 128, 214)})
SHADE = (.50, .62, .80)
BONE_R = B.BONE_R
HEAD = ((0, -.09, 1.25), 1.26); BONE_XF = {'head': HEAD, 'jaw': HEAD}
TEXEL = {**B.TEXEL, 'crest': 1.3, 'streamer': .9}
RIB = [((0, .21, .64), (0, .30, .46), (0, .36, .28), (0, .41, .08), (0, .44, -.10)), ((.06, .20, .64), (.17, .27, .50), (.23, .33, .34), (.215, .38, .14), (.27, .42, -.04))]


def curve(i, n=60):
    a = np.array(RIB[i]); t = np.linspace(0, 4, n); return np.stack([np.interp(t, range(5), a[:, k]) for k in range(3)], 1)


def parts():
    out = B.parts()
    h = next(p for p in out if p.name == 'head')
    h.items = [i for i in h.items if i[2] != 'gold']               # 炎のとさかを外す
    for y, z, l in ((.0, 1.43, .13), (.04, 1.39, .15), (.05, 1.33, .15)): tuft(h, (0, y, z), (0, 1, .25), l, .034, bend=(0, .2, -.2), k=.012, mat='skin')
    for z, l in ((1.36, .10), (1.33, .12), (1.29, .11)): tuft(h, (.112, -.13, z), (.9, .25, .35), l, .022, k=.010, mat='skin', mirror=True)
    c = Part('crest', voxel=.0050, tris=220, bone='head'); c.chain([(0, -.125, 1.42, .014), (0, -.120, 1.50, .032), (0, -.105, 1.60, .026), (0, -.085, 1.74, .002)], n=4, k=.004, mat='crest')
    s = Part('streamer', voxel=.0070, tris=1300); s.bones = ['tail1', 'tail2', 'tail3']
    for i in (0, 1):
        q = curve(i, 11)
        for j, p in enumerate(q):          # くびれを繰り返す帯
            t = j / 10; w = (.062 if j % 2 else .036) * (1 - .35 * t); s.ball(p, (w, .012, .052), rot(18, 0, 0), k=.018, mat='pale', mirror=i > 0)
        s.cone(q[-1], q[-1] + [0, .02, -.09], .030, .002, k=.01, mat='pale', mirror=i > 0)
        for j in range(1, 10, 2):          # 縁のとげ
            w = .060 * (1 - .035 * j)
            for sg in (1, -1): s.cone(q[j] + [sg * w * .8, 0, 0], q[j] + [sg * (w + .030), .0, .022], .012, .001, k=.006, mat='edge', mirror=i > 0)
    out += [c, s]
    for p in out:
        if p.bone in ('head', 'jaw'): p.xf = HEAD
    return out


def sheets():
    out = [s for s in B.sheets() if s['name'] != 'tail']
    for s in out:                          # 羽を幅広く、大きく重ねる
        a, b = np.array(s['a']), np.array(s['b']); m = (a + b) / 2; k = {'prim': 1.55, 'mid': 1.6, 'cov': 1.7}[s['name']]; s['a'], s['b'] = [[tuple(q) for q in m + (e - m) * k] for e in (a, b)]
    for x, ln, dx in ((.03, .30, .10), (.07, .28, .34), (.10, .24, .62)):
        d = np.array([dx, .75, -.75]); d /= np.linalg.norm(d); out.append(dict(name='short', sag=.02, res=(3, 5), out='fo', inn='fi', facing=(0, 1, .6), bones=['tail1', 'tail2'], **feather((x, .24, .64), d, np.cross(d, [0, 1, .5]), ln, .055)))
    return out


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'crest': return mix(C, col['pale'], .75 * ss(1.50, 1.72, z) + .35 * ss(.3, .9, N[:, 0]))
    if part == 'streamer':
        d = np.min([np.abs(x - np.interp(-z, -curve(i)[:, 2], curve(i)[:, 0])) + 9 * (np.abs(y - np.interp(-z, -curve(i)[:, 2], curve(i)[:, 1])) > .08) for i in (0, 1)], 0)
        C = mix(C, col['edge'], ss(.030, .042, d)); return mix(C, col['ice'], .5 * ss(.02, .0, d))
    if part == 'legs': return C * (.75 + .5 * noise(P * [20, 20, 70]))[:, None]
    if part in ('body', 'head', 'wingarm'):
        fl = noise(P * [9, 9, 5]); C = mix(np.tile(col['ice'], (len(P), 1)), col['skin'], .75 * ss(.50, .60, fl) * ss(.75, .3, N[:, 2]) + .55 * ss(-.1, .7, N[:, 1]) + .45 * ss(.0, .7, -N[:, 2])); C = mix(C, col['pale'], .8 * ss(.44, .36, fl) * ss(.4, -.2, N[:, 1]))
        if part == 'head': C = mix(C, np.array([92, 52, 140]) / 255, .9 * ss(.050, .034, np.sqrt((x - .070) ** 2 + 2.2 * (z - 1.338) ** 2)) * ss(-.13, -.17, y))
        return C
    return B.paint(part, P, N, C, noise)


def detail(part, HP, HN, Scales, noise):
    if part == 'crest': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .12))
    if part == 'streamer': return lambda q: (noise(q * 50) * .0012, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .5))
    if part in ('body', 'head', 'wingarm'):       # うろこに見えないよう、毛先の流れる羽毛に
        return lambda q: (noise(q * [38, 38, 11]) * .0085 + noise(q * [95, 95, 26]) * .0030, .70 + .3 * noise(q * [38, 38, 11]), noise(q * [30, 30, 9]), np.full(len(q), .55))
    return _detail(part, HP, HN, Scales, noise)


def paint_sheet(name, side, P, UV, base, noise):
    u, v = UV[:, 0], UV[:, 1]; m = np.abs(u - .5) * 2; col = {k: np.array(c) / 255 for k, c in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    t0 = {'prim': .30, 'mid': .55, 'cov': .85, 'short': .4}[name]; b = v + .22 * (u - .5) + .10 * noise(P * 8)
    c = np.tile(col['gold'], (len(P), 1)); c = mix(c, col['pale'], .7 * ss(.5, .42, b)); c = mix(c, col['skin'], .95 * ss(t0, t0 + .10, b)); c = mix(c, col['deep'], .7 * ss(t0 + .38, t0 + .46, b + .25 * (u - .5)))
    if side == 'out': c = c + (col['skin'] - c) * .45
    c = mix(c, col['pale'], .7 * ss(.09, .03, m)); c = mix(c, col['deep'], .35 * ss(.88, 1, m)); return c * (.94 + .08 * np.sin(v * 26 + m * 7))[:, None], lambda q: noise(q * 60) * .0012, np.full(len(P), .45)
