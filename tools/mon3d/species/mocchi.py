"""モッチー(属性 mocchi)。もちもちの体に、頭から背中へ葉っぱの甲をかぶった生き物。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'mocchi'
MOTION = 'chubby'
PALETTE = {
    'skin': (252, 172, 198), 'deep': (238, 112, 152), 'pale': (255, 214, 224), 'leaf': (126, 186, 96), 'leafd': (58, 122, 66), 'leafl': (176, 220, 134),
    'beak': (248, 200, 84), 'beakd': (222, 142, 52), 'mouth': (142, 34, 52), 'tongue': (232, 98, 116), 'eye': (62, 22, 32), 'white': (255, 255, 255), 'nail': (246, 128, 152),
}
SHADE = (.62, .34, .42)

BONES = {
    'hips':   (None,    (0, .02, .56), (0, .02, .72)),
    'spine':  ('hips',  (0, .02, .74), (0, .02, .96)),
    'chest':  ('spine', (0, .02, .98), (0, .02, 1.22)),
    'neck':   ('chest', (0, .02, 1.26), (0, .0, 1.40)),
    'head':   ('neck',  (0, .0, 1.42), (0, -.02, 1.90)),
    'jaw':    ('head',  (0, -.24, 1.445), (0, -.62, 1.42)),
    'thighL': ('hips',  (.23, .02, .54), (.245, -.04, .31)),
    'shinL':  ('thighL', (.245, -.04, .31), (.25, .03, .10)),
    'footL':  ('shinL', (.25, .03, .10), (.255, -.20, .05)),
    'clavL':  ('chest', (.25, .0, 1.20), (.40, .0, 1.18)),
    'armL':   ('clavL', (.42, .0, 1.17), (.57, .0, .95)),
    'foreL':  ('armL',  (.57, .0, .95), (.64, -.05, .76)),
    'handL':  ('foreL', (.64, -.05, .76), (.66, -.08, .64)),
}
BONE_R = {'hips': .34, 'spine': .40, 'chest': .40, 'neck': .34, 'head': .40, 'jaw': .1, 'thigh': .20, 'shin': .16, 'foot': .14, 'clav': .20, 'arm': .13, 'fore': .12, 'hand': .10}
TEXEL = {'body': 1.0, 'eyes': 2.2, 'beak': 1.5, 'jaw': 1.4, 'nails': .8}


def parts():
    b = Part('body', voxel=.0105, tris=4400)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'head', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    b.ball((0, .0, 1.61), (.495, .435, .385), k=.05)                                              # 頭
    b.ball((.24, -.13, 1.47), (.235, .235, .185), k=.10, mirror=True)                             # ほっぺ
    b.ball((0, .02, 1.08), (.430, .385, .36), k=.09)
    b.ball((0, -.01, .76), (.475, .435, .40), k=.14)                                              # おなか
    b.ball((.13, .16, .60), (.27, .25, .21), k=.10, mirror=True)
    b.cone((.235, .01, .50), (.25, .02, .12), .205, .150, k=.09, mirror=True)
    b.ball((.255, -.055, .085), (.165, .215, .085), k=.05, mirror=True)
    for x, y in ((.165, -.235), (.258, -.262), (.348, -.225)): b.ball((x, y, .066), (.054, .058, .056), k=.03, mirror=True)
    b.chain([(.37, .0, 1.19, .125), (.50, .0, 1.05, .125), (.595, -.02, .88, .122), (.645, -.05, .75, .112)], k=.06, mirror=True)
    b.ball((.655, -.065, .705), (.100, .108, .095), k=.04, mirror=True)
    for x, y in ((.600, -.115), (.665, -.140), (.722, -.105)): b.ball((x, y, .645), (.036, .040, .044), k=.022, mirror=True)
    b.ball((0, .40, .36), (.115, .13, .10), rot(-35, 0, 0), k=.05, mat='leaf')                     # しっぽ
    out = [b]

    u = Part('beak', voxel=.0068, tris=820, bone='head')
    u.ball((0, -.37, 1.505), (.330, .215, .072), rot(4, 0, 0), k=.03, mat='beak')
    u.ball((0, -.50, 1.512), (.225, .150, .060), rot(9, 0, 0), k=.05, mat='beak')
    u.ball((.0, -.40, 1.545), (.12, .15, .062), rot(8, 0, 0), k=.05, mat='beak')
    u.ball((.050, -.545, 1.568), (.014, .020, .012), k=.008, cut=True, mat='beakd', mirror=True)
    u.ball((0, -.40, 1.435), (.285, .200, .035), k=.012, cut=True, mat='mouth')
    j = Part('jaw', voxel=.0068, tris=620, bone='jaw')
    j.ball((0, -.36, 1.440), (.305, .200, .052), rot(-2, 0, 0), k=.03, mat='beak')
    j.ball((0, -.47, 1.438), (.205, .140, .046), k=.05, mat='beak')
    j.ball((0, -.38, 1.485), (.265, .195, .040), k=.012, cut=True, mat='mouth')
    j.ball((0, -.36, 1.440), (.135, .170, .026), k=.004, mat='tongue')
    e = Part('eyes', voxel=.0050, tris=300, bone='head')
    e.ball((.268, -.330, 1.660), (.066, .042, .072), rot(-6, 0, 38), k=.001, mat='eye', mirror=True)
    n = Part('nails', voxel=.0062, tris=320); n.bones = ['foot', 'shin', 'hand', 'fore']
    for x, y in ((.165, -.285), (.258, -.313), (.348, -.275)): n.ball((x, y, .060), (.024, .020, .022), k=.002, mat='nail', mirror=True)
    for x, y in ((.600, -.130), (.665, -.156), (.722, -.120)): n.ball((x, y, .615), (.019, .018, .022), k=.002, mat='nail', mirror=True)
    return out + [u, j, e, n]


def sheets(): return []


def leaf(P):
    """葉の甲。(範囲0-1, 縁の盛り上がり0-1, 節の位置) — 額から頭の上を通り、背中の下で尖る"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    # 道のり s: 額の縁が0、頭のてっぺんが約0.35、背中を下りて1.9あたりで尖る
    a = np.arctan2(y, z - 1.52)                                # 頭の上をまわる角度(前 - / 後ろ +)
    s = np.where(z > 1.52, .35 + a * .42, .35 + .66 + (1.52 - z))
    s = np.where((y < 0) & (z <= 1.52), -1, s)
    w = np.interp(s, [-.1, .05, .2, .5, 1.0, 1.5, 1.85, 2.08, 2.2], [.36, .355, .33, .30, .29, .325, .27, .10, .0])
    start = .10 - .62 * x * x                                 # 額側の縁は笑った口の形
    e = np.minimum(np.minimum(w - x, (s - start) * .9), 2.16 - s)
    e = np.where(s < -.5, -1, e)
    return ss(.0, .022, e), ss(.0, .02, e) * ss(.085, .050, e), s


def displace(part, P, N):
    if part != 'body': return np.zeros(len(P))
    m, rim, s = leaf(P)
    f = (s / .205) % 1
    arm = ss(.44, .40, np.abs(P[:, 0]))
    return arm * (m * (.030 + .010 * np.sin(np.pi * f)) + rim * .020 - m * (1 - rim) * .014 * ss(.09, .0, np.minimum(f, 1 - f)))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'body':
        tail = ss(.30, .36, y) * ss(.46, .40, z)
        C = mix(C, col['pale'], .75 * ss(-.15, -.6, N[:, 1]) * ss(.36, .12, x) * ss(.40, .60, z) * ss(1.28, 1.12, z))        # おなか
        C = mix(C, col['deep'], .42 * ss(.45, .05, z) + .30 * ss(.52, .64, x))
        C = mix(C, col['deep'], .55 * ss(.155, .03, np.sqrt((x - .35) ** 2 + (z - 1.475) ** 2)) * ss(-.05, -.2, y))          # ほっぺの赤み
        C = mix(C, col['pale'], .35 * ss(.4, .9, N[:, 2]) * ss(1.3, 1.5, z))
        m, rim, s = leaf(P); m = m * ss(.44, .40, x)
        f = (s / .205) % 1
        g = mix(np.tile(col['leaf'], (len(P), 1)), col['leafl'], .75 * np.sin(np.pi * f) * (.6 + .5 * noise(P * 6)))
        g = mix(g, col['leafd'], .75 * ss(.10, .0, np.minimum(f, 1 - f)) * (1 - rim) + .22 * rim)
        g = mix(g, col['leafd'], .5 * ss(.012, .0, x) * (1 - rim))
        C = C + (g - C) * np.maximum(m, 0)[:, None]
        C = mix(C, col['leaf'], tail)
    elif part in ('beak', 'jaw'):
        C = mix(C, col['beakd'], (.65 * ss(.16, .34, x) + .35 * ss(-.42, -.30, y)) * (C[:, 1] > .45))
    elif part == 'eyes':
        d = np.array([.268, -.330, 1.660]); Q = P * [np.where(P[:, 0] < 0, -1, 1)[0], 1, 1] - d
        t = np.array([np.cos(np.radians(38)), np.sin(np.radians(38)), 0]); a, b = Q @ t, Q[:, 2]
        C = mix(C, np.array([150, 56, 78]) / 255, .8 * ss(-.012, -.05, b))
        C = mix(C, col['white'], ss(.022, .016, np.sqrt((a + .018) ** 2 + (b - .030) ** 2)))
        C = mix(C, col['white'], .8 * ss(.011, .007, np.sqrt((a - .022) ** 2 + (b + .028) ** 2)))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'eyes': return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .08))
    if part == 'nails': return lambda q: (noise(q * 60) * .0008, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), .3))
    if part in ('beak', 'jaw'):
        return lambda q: (noise(q * [90, 14, 90]) * .0022 + noise(q * 120) * .0007, np.ones(len(q)), noise(q * 16), np.full(len(q), .42))

    def f(q):
        m, rim, s = leaf(q); m = m * ss(.44, .40, np.abs(q[:, 0]))
        vein = np.abs(np.sin((s * 24 - np.abs(q[:, 0]) * 26)))           # 葉脈
        lf = ss(.16, .0, vein) * (1 - rim)
        h = (1 - m) * (noise(q * 75) * .0011 + noise(q * 26) * .0020) + m * (lf * .0032 + noise(q * 60) * .0016)
        return h, 1 - m * lf * .10, .5 * (1 - m) + m * noise(q * 24), .46 + .14 * m
    return f
