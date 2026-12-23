"""デュラハン(属性 dullahan)。白と金の生きた鎧。右手に剣、左腕に丸盾。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss

NAME = 'dullahan'
MOTION = 'knight'
PALETTE = {'skin': (234, 238, 250), 'shade': (166, 176, 214), 'gold': (252, 192, 58), 'goldd': (188, 122, 26), 'navy': (34, 40, 66), 'black': (14, 16, 26), 'red': (232, 30, 26), 'redd': (140, 10, 16), 'steel': (222, 230, 244)}
SHADE = (.50, .52, .66)
BONES = {
    'hips':   (None, (0, .02, .86), (0, .02, .98)), 'spine': ('hips', (0, .02, .98), (0, .02, 1.10)), 'chest': ('spine', (0, .02, 1.10), (0, .02, 1.42)), 'neck': ('chest', (0, .02, 1.44), (0, .0, 1.50)),
    'head':   ('neck', (0, .0, 1.50), (0, -.02, 1.86)), 'crest1': ('head', (0, .02, 1.86), (0, .02, 1.98)), 'crest2': ('crest1', (0, .02, 1.98), (0, .02, 2.12)),
    'thighL': ('hips', (.145, .02, .84), (.165, -.02, .50)), 'shinL': ('thighL', (.165, -.02, .50), (.175, .03, .12)), 'footL': ('shinL', (.175, .03, .12), (.18, -.16, .04)),
    'clavL':  ('chest', (.18, .02, 1.36), (.34, .02, 1.36)), 'armL': ('clavL', (.40, .02, 1.33), (.44, .04, 1.03)), 'foreL': ('armL', (.44, .04, 1.03), (.47, -.03, .74)), 'handL': ('foreL', (.47, -.03, .72), (.475, -.06, .62)), 'toolL': ('handL', (.475, -.075, .655), (.475, -.8, .5)),
}
BONE_R = {'hips': .2, 'spine': .15, 'chest': .3, 'neck': .1, 'head': .2, 'crest1': .1, 'crest2': .1, 'thigh': .12, 'shin': .12, 'foot': .12, 'clav': .2, 'arm': .12, 'fore': .12, 'hand': .1, 'tool': .1}
TEXEL = {'helm': 1.5, 'chest': 1.1, 'joints': .5, 'shield': 1.0, 'sword': 1.0}


def parts():
    out = []

    def P(name, bone, tris, voxel=.0080, only=False):
        p = Part(name, voxel=voxel, tris=tris, bone=bone, only=only); out.append(p); return p
    j = Part('joints', voxel=.0115, tris=620); j.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']; out.append(j)
    j.chain([(0, .02, .86, .13), (0, .02, 1.02, .135), (0, .02, 1.28, .16), (0, .02, 1.50, .09)], k=.02, mat='navy')
    j.chain([(.08, .02, .86, .09), (.145, .02, .80, .092), (.165, -.02, .50, .070), (.175, .03, .13, .060)], k=.02, mat='navy', mirror=True); j.chain([(.20, .02, 1.36, .09), (.40, .02, 1.33, .080), (.44, .04, 1.03, .062), (.47, -.03, .72, .050)], k=.02, mat='navy', mirror=True)
    c = P('chest', 'chest', 1300)
    c.block((.125, .0, 1.285), (.165, .185, .185), rot(-4, 7, -8), taper=(1.2, 1.05), chip=.24, seed=2, k=.006, mirror=True); c.block((0, -.01, 1.29), (.20, .185, .17), taper=(1.25, 1.05), chip=.24, seed=4, k=.006)
    c.cone((0, .02, 1.44), (0, .01, 1.475), .165, .145, k=.01, mat='gold')
    c.block((0, -.200, 1.33), (.050, .022, .135), rot(-4), taper=(1.5, 1), chip=.4, seed=5, k=.003, mat='gold')         # 胸の紋章
    for z, l, a in ((1.40, .10, 24), (1.325, .085, 14), (1.255, .06, 2)): c.chain([(.02, -.205, z - .03, .026), (l * .7, -.200, z - .015 + .02 * a / 24, .020), (l, -.190, z + .035, .003)], n=4, k=.006, mat='gold', mirror=True)
    p = P('pauldron', 'clav', 820)
    p.ball((.385, .02, 1.375), (.155, .165, .115), rot(0, 12, 0), k=.01, mirror=True); p.block((.33, .02, 1.42), (.12, .135, .055), rot(0, 14, 0), chip=.24, seed=9, k=.02, mirror=True)
    p.cone((.30, -.02, 1.285), (.52, -.02, 1.255), .001, .001, k=.001, mirror=True)
    for y in (-.13, -.045, .045, .13): p.cone((.44, y * 1.05, 1.285), (.53, y * .95, 1.275), .036, .032, k=.03, mat='gold', mirror=True)
    p.chain([(.50, -.02, 1.32, .050), (.57, -.02, 1.38, .042), (.595, -.01, 1.46, .024), (.600, .0, 1.54, .002)], k=.02, mat='gold', mirror=True); p.chain([(.50, .02, 1.40, .034), (.545, .02, 1.45, .024), (.555, .02, 1.51, .002)], k=.012, mat='gold', mirror=True)
    u = P('upperarm', 'arm', 260); u.block((.425, .03, 1.165), (.078, .085, .105), rot(0, -6, 0), taper=(.92, .92), chip=.24, seed=12, k=.004, mirror=True)
    f = P('gauntlet', 'fore', 620); f.block((.458, .0, .885), (.095, .100, .130), rot(-6, -4, 0), taper=(.80, .82), chip=.24, seed=15, k=.004, mirror=True)
    f.block((.450, .015, 1.010), (.092, .098, .026), rot(-6, -4, 0), chip=.4, seed=16, k=.004, mat='gold', mirror=True); f.block((.466, -.015, .765), (.106, .110, .020), rot(-6, -4, 0), chip=.4, seed=17, k=.004, mat='gold', mirror=True); f.chain([(.545, .02, .97, .03), (.585, .03, 1.03, .018), (.60, .04, 1.10, .002)], n=4, k=.01, mat='gold', mirror=True)
    h = P('hand', 'hand', 420, .0070); h.block((.473, -.050, .665), (.056, .064, .056), chip=.6, seed=18, k=.006, mirror=True)
    for z in (.700, .672, .644, .618): h.cone((.435, -.110, z), (.500, -.118, z), .021, .021, k=.006, mirror=True)
    w = P('waist', 'hips', 900)
    w.cone((0, .02, 1.045), (0, .02, 1.02), .185, .190, k=.004, mat='gold'); w.ball((0, .02, .965), (.200, .165, .075), k=.01)
    for x, y, a, b, s in ((.175, -.09, -12, 40, 21), (.215, .06, -16, 95, 22), (.10, .17, -10, 160, 23)): w.block((x, y, .885), (.085, .022, .105), rot(0, 0, b) @ rot(-14), taper=(.72, .9), chip=.24, seed=s, k=.003, mirror=True)
    w.block((0, -.165, .925), (.085, .030, .075), rot(-8), taper=(1.2, .9), chip=.6, seed=24, k=.004, mat='gold'); w.ball((0, -.195, .945), (.046, .020, .046), k=.004); w.cone((0, -.165, .88), (0, -.135, .755), .062, .006, k=.02, mat='gold'); w.block((0, .19, .88), (.075, .022, .10), rot(12), taper=(1.3, .9), chip=.24, seed=25, k=.003)
    t = P('thigh', 'thigh', 380); t.block((.158, .0, .685), (.098, .108, .135), rot(3, -3, 0), taper=(1.12, 1.12), chip=.24, seed=31, k=.004, mirror=True)
    s = P('greave', 'shin', 800)
    s.block((.171, .01, .325), (.110, .120, .175), rot(-5, 0, 0), taper=(.74, .74), chip=.24, seed=33, k=.004, mirror=True); s.block((.167, -.055, .520), (.085, .075, .052), chip=.24, seed=34, k=.004, mat='gold', mirror=True)
    s.cone((.167, -.125, .53), (.167, -.118, .655), .040, .002, k=.012, mat='gold', mirror=True); s.cone((.169, -.118, .50), (.171, -.122, .36), .036, .002, k=.012, mat='gold', mirror=True); s.block((.172, .025, .150), (.128, .135, .020), rot(-5, 0, 0), chip=.3, seed=35, k=.004, mat='gold', mirror=True)
    b = P('boot', 'foot', 420); b.block((.178, -.045, .075), (.112, .160, .062), rot(5, 0, 0), taper=(.86, .84), chip=.24, seed=41, k=.004, mirror=True); b.block((.178, -.045, .020), (.120, .172, .021), chip=.25, seed=42, k=.004, mat='gold', mirror=True)
    m = P('helm', 'head', 1700, .0062)
    m.ball((0, .0, 1.665), (.172, .185, .195), k=.01); m.block((0, -.02, 1.575), (.150, .155, .075), taper=(1.1, 1.05), chip=.5, seed=51, k=.02)
    m.box((0, -.20, 1.640), (.120, .060, .046), rot(-4), round=.02, k=.006, cut=True, mat='black')                # 目の奥
    for x in (.042, .098): m.block((x, -.182, 1.525), (.022, .016, .052), chip=.3, seed=52, k=.003, mirror=True)
    m.block((0, -.200, 1.600), (.022, .022, .085), rot(-5), taper=(.8, .8), chip=.5, seed=53, k=.004, mat='gold')
    m.chain([(.015, -.190, 1.660, .020), (.065, -.184, 1.690, .022), (.125, -.140, 1.705, .020), (.170, -.05, 1.68, .016)], k=.010, mat='gold', mirror=True)
    for i, (x, y, z) in enumerate(((0, -.150, 1.79), (.07, -.135, 1.785), (.125, -.085, 1.765), (.155, -.01, 1.745))): m.chain([(x, y - .02, z - .085, .034), (x * .92, y + .015, z + .01, .040), (x * .62, y + .10, z + .085, .026), (x * .35, .03, 1.875, .014)], n=4, k=.008, mat='gold', mirror=x > 0)
    m.chain([(.170, .03, 1.71, .034), (.185, .03, 1.62, .032), (.165, .02, 1.53, .016)], k=.01, mat='gold', mirror=True); m.ball((0, .02, 1.870), (.045, .070, .030), k=.01, mat='gold')
    q = Part('plume', voxel=.0070, tris=260); q.bones = ['crest1', 'crest2']; out.append(q); q.block((0, .03, 1.995), (.030, .075, .125), rot(-6), taper=(1.8, 1.35), chip=.3, seed=55, k=.004, mat='red')
    d = P('shield', 'fore', 760, .0095, True)                      # 左腕の丸盾
    d.ball((.615, -.03, .86), (.050, .295, .335), k=.004); d.ball((.640, -.03, .86), (.052, .205, .235), k=.004, mat='gold'); d.ball((.672, -.03, .86), (.045, .085, .098), k=.014, mat='gold'); d.box((.51, -.03, .86), (.075, .34, .37), k=.004, cut=True, mat='shade'); d.cone((.50, -.01, .86), (.60, -.02, .86), .035, .035, k=.01, mat='goldd')
    e = P('sword', 'tool', 760, .0068, 'R')
    e.cone((.475, .06, .672), (.475, -.17, .638), .020, .020, k=.002, mat='goldd'); e.ball((.475, .085, .676), (.033, .033, .033), k=.006, mat='gold')
    R = rot(8.4); e.block((.475, -.205, .633), (.028, .034, .125), R, chip=.6, seed=61, k=.006, mat='gold'); e.cone((.475, -.20, .74), (.475, -.27, .80), .024, .003, k=.01, mat='gold'); e.cone((.475, -.20, .53), (.475, -.27, .445), .024, .003, k=.01, mat='gold')
    e.block((.475, -.52, .586), (.021, .30, .072), R, chip=.35, seed=63, k=.002, mat='steel'); e.ball((.475, -.80, .5445), (.020, .20, .072), R, k=.004, mat='steel')
    for x in (.452, .498): e.box((x, -.50, .589), (.0085, .27, .017), R, k=.002, cut=True, mat='navy')
    return out


def sheets(): return []
def displace(part, P, N): return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    w = (C.min(1) > .75); g = (C[:, 0] > .85) & (C[:, 2] < .45)
    C = mix(C, col['shade'], (.55 * ss(.1, .8, -N[:, 2]) + .35 * ss(.5, .8, noise(P * 4)) + .25 * ss(.2, .9, N[:, 1])) * w)
    C = mix(C, col['goldd'], (.6 * ss(.0, .8, -N[:, 2]) + .35 * ss(.45, .8, noise(P * 7))) * g); C = mix(C, np.array([255, 236, 150]) / 255, .5 * ss(.4, .95, N[:, 2]) * g)
    if part == 'plume': C = mix(C, col['redd'], .7 * ss(.55, .8, noise(P * [20, 34, 4])))
    if part == 'shield':
        r = np.hypot((P[:, 1] + .03) / .205, (P[:, 2] - .86) / .235); a = np.arctan2(P[:, 2] - .86, P[:, 1] + .03)
        C = mix(C, col['goldd'], .8 * ss(.05, .02, np.abs(r - .62)) + .8 * ss(.05, .02, np.abs(r - .93)) + .85 * ss(.62, .70, noise(np.c_[a * 9, r * 9, r * 0])) * ss(.10, .06, np.abs(r - .78)) * g)
    return C


def detail(part, HP, HN, Scales, noise):
    r = {'joints': .75, 'plume': .8, 'sword': .18}.get(part, .26)

    def f(q):
        s = noise(q * [18, 18, 80]); sc = ss(.86, .92, noise(q * [60, 60, 12] + 3)); return s * .0008 + noise(q * 60) * .0006 - sc * .0016, 1 - .30 * sc, .6 * noise(q * 6) + .4 * s, np.full(len(q), r) + .16 * s
    return f
