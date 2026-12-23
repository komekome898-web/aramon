"""黒衣の大剣使い【覚醒】。全身を黒鉄の重ね鎧がおおい、面の奥で目が赤く燃える。兜はV字に重なる板と、まっすぐ立つ4本の角。"""
import numpy as np
import guts_ssr_v1 as S
import human as H
from sculpt import Blade, Part, rot, smoothstep as ss
from guts_ssr_v1 import MOTION, CRISP, SHADE, BONES_AWAKE as BONES, BONE_R, displace, UARM, FARM, THIGH, SHIN, CUIR, P_

NAME = 'guts_ssr_awake'
EXTRA = {'glow': .36, 'dim': .72, 'bound': 1.9}
TEXEL = {**S.TEXEL, 'helm': 2.4}
PALETTE = {**S.PALETTE, 'steel': (66, 66, 76), 'steeld': (24, 24, 30), 'steell': (128, 130, 144), 'gold': (255, 0, 255), 'goldd': (26, 26, 32)}


def rings(p, line, d, n, z0, z1, fl=.012):
    """上から下へ重なる輪の板。1枚ごとに下が少し開く"""
    a = np.array(line); o = np.argsort(a[:, 2]); f = lambda z: np.array([np.interp(z, a[o, 2], a[o, i]) for i in range(4)]); h = (z0 - z1) / n
    for i in range(n): t, b = f(z0 - i * h), f(z0 - (i + 1) * h - .008); p.cone(t[:3], b[:3], t[3] + d, b[3] + d + fl, k=.002, mat='steel', mirror=True)


def parts():
    o = []; S.under(o); S.fists(o, 'steel'); S.scarf(o); S.blade(o)
    c = P_(o, 'chest', None, 1900, .0080); c.bones = ['chest', 'spine']; H.stack(c, [(z, a, b, y) for z, a, b, y in CUIR[:3]], n=10, mat='steel', k=.02); c.block((.115, -.120, 1.330), (.125, .070, .080), rot(-8, 0, -14), taper=(1.1, .9), chip=.4, seed=2, k=.006, mat='steel', mirror=True); c.block((0, -.190, 1.29), (.030, .030, .120), chip=.4, seed=3, k=.006, mat='steel')
    for i, z in enumerate((1.225, 1.165, 1.105, 1.045)): w = .232 - .012 * i; H.stack(c, [(z + .03, w - .010, .168 - .006 * i, .01), (z - .026, w + .006, .180 - .006 * i, .01)], n=4, mat='steel', k=.003); c.cone((0, -.17, z + .01), (0, -.20 + .004 * i, z - .045), .035, .006, k=.004, mat='steel')
    p = P_(o, 'pauldron', 'clav', 1500, .0076)
    for i in range(3): p.ball((.355 + .018 * i, .01, 1.385 - .045 * i), (.140 + .010 * i, .155 + .006 * i, .070), rot(0, 18 + 8 * i, 0), k=.003, mat='steel', mirror=True)
    for y in (-.11, .0, .11): p.cone((.42, y, 1.42), (.54, y * 1.35, 1.52), .040, .002, k=.008, mat='steel', mirror=True); p.cone((.47, y, 1.32), (.57, y * 1.25, 1.34), .032, .002, k=.008, mat='steel', mirror=True)
    a = P_(o, 'armplate', 'arm', 560); rings(a, UARM, .014, 3, 1.25, 1.06); f = P_(o, 'gauntlet', 'fore', 800); rings(f, FARM, .014, 4, 1.02, .74)
    f.chain([(.50, .06, .98, .032), (.55, .09, 1.05, .020), (.57, .11, 1.12, .002)], n=4, k=.01, mat='steel', mirror=True); f.chain([(.52, .04, .88, .026), (.565, .06, .94, .003)], n=3, k=.008, mat='steel', mirror=True)
    w = P_(o, 'waist', 'hips', 1000); H.stack(w, [(1.01, .200, .160, .02), (.95, .215, .170, .02)], n=5, mat='steel', k=.004)
    for i, z in enumerate((.93, .87, .81)): w.block((0, -.150 + .008 * i, z), (.085 - .020 * i, .030, .040), chip=.4, seed=i, k=.003, mat='steel')
    for i in range(3): w.block((.215 + .012 * i, .02, .935 - .055 * i), (.040, .120, .040), rot(0, -14, 0), chip=.3, seed=6 + i, k=.003, mat='steel', mirror=True)
    t = P_(o, 'thigh', 'thigh', 900); rings(t, THIGH, .008, 5, .84, .53, .012); s = P_(o, 'greave', 'shin', 1100); rings(s, SHIN, .014, 5, .46, .12); s.block((.166, -.070, .51), (.066, .050, .050), chip=.5, seed=9, k=.006, mat='steel', mirror=True); s.cone((.166, -.10, .52), (.166, -.165, .60), .034, .002, k=.010, mat='steel', mirror=True)
    b = P_(o, 'boot', 'foot', 560); b.ball((.178, -.050, .062), (.074, .150, .062), k=.02, mat='steel', mirror=True); b.box((0, 0, -.06), (1, 1, .062), k=.004, cut=True, mat='blackd'); b.ball((.176, .03, .10), (.066, .070, .07), k=.02, mat='steel', mirror=True)
    for y in (-.06, -.11, -.155): b.block((.178, y, .085 + .22 * (y + .11)), (.066, .030, .030), rot(18), chip=.4, seed=4, k=.003, mat='steel', mirror=True)
    h = P_(o, 'helm', 'head', 3200, .0048, soft=.0012); D = dict(mirror=True); B_ = lambda a, b, wa, wb, ha, hb, n, k=.004: h.add(Blade(np.array(a, float), np.array(b, float), wa, wb, ha, hb, np.array(n, float)), k=k, mat='steel', mirror=abs(a[0]) + abs(b[0]) > .01)
    h.ball((0, -.030, 1.665), (.080, .100, .098), k=.004, mat='blackd'); h.cone((0, .02, 1.46), (0, .01, 1.62), .072, .070, k=.004, mat='blackd'); h.ball((0, .030, 1.755), (.104, .118, .100), k=.004, mat='steel')
    h.block((.050, -.055, 1.795), (.052, .052, .046), rot(22, 16, -20), taper=(.7, .7), chip=.4, seed=3, k=.006, mat='steel', mirror=True); B_((0, -.148, 1.735), (0, -.090, 1.842), .016, .014, .020, .018, (0, -1, .5)); h.chain([(0, -.090, 1.842, .014), (0, .02, 1.858, .014), (0, .11, 1.825, .012), (0, .145, 1.760, .010)], k=.004, mat='steel'); h.ball((.060, .07, 1.70), (.050, .080, .070), k=.004, mat='steel', mirror=True); [h.block((0, .110 - .012 * i, 1.690 - .050 * i), (.070 - .004 * i, .026, .034), rot(-14), taper=(.8, .9), chip=.4, seed=i, k=.003, mat='steel') for i in range(3)]                # 額の面と中央の稜線
    B_((0, -.140, 1.755), (0, -.176, 1.655), .040, .006, .022, .008, (0, -1, .1)); B_((.098, -.045, 1.785), (.022, -.142, 1.708), .022, .016, .016, .014, (.5, -1, .3))                                                                                               # くちばし形の眉間と、つり上がった眉の板
    B_((.112, -.010, 1.728), (.055, -.105, 1.668), .032, .032, .016, .016, (.7, -1, 0)); B_((.055, -.105, 1.668), (.004, -.168, 1.606), .032, .016, .014, .012, (.6, -1, 0)); B_((.108, .012, 1.672), (.058, -.088, 1.614), .028, .028, .015, .015, (.7, -1, -.1)); B_((.058, -.088, 1.614), (.003, -.152, 1.560), .028, .008, .013, .010, (.6, -1, -.1))       # V字に重なるほおとあごの板
    for t in (.12, .34, .56, .78): q = np.array([.100, -.004, 1.652]) * (1 - t) + np.array([.010, -.140, 1.556]) * t; h.cone(q, q + [.020, -.012, -.030], .012, .001, k=.003, mat='steel', **D)
    h.cone((.100, -.052, 1.752), (.026, -.136, 1.684), .0125, .0115, k=.001, mat='ember', **D); h.cone((.084, -.060, 1.672), (.018, -.137, 1.612), .0085, .0085, k=.001, mat='ember', **D)
    for a, b, c, w in (((.074, -.030, 1.822), (.092, -.028, 1.905), (.090, -.040, 2.030), .022), ((.104, .012, 1.790), (.130, .014, 1.870), (.134, -.004, 1.975), .024)): B_(a, b, w, w * .85, .012, .010, (.3, -1, 0)); B_(b, c, w * .85, .002, .010, .002, (.3, -1, 0))                       # まっすぐ立つ4本の角
    for a, d, l in (((.104, .000, 1.742), (1, .15, .45), .085), ((.108, .012, 1.705), (1, .25, .05), .080), ((.104, .020, 1.662), (1, .35, -.15), .070), ((.092, .030, 1.620), (1, .4, -.4), .055)): a, d = np.array(a), np.array(d) / np.linalg.norm(d); h.cone(a, a + d * l, .024, .001, k=.004, mat='steel', **D)
    h.xf = S.HX
    return o


def paint(part, P, N, C, noise):
    col, mix = H.mixer(PALETTE); C = S.coat(PALETTE, part, P, N, C, noise, wear=.15)
    if part == 'blade': return S.coat(S.PALETTE, part, P, N, np.where((np.linalg.norm(C - 0, axis=1) >= 0)[:, None], blade_base(P, C), C), noise, wear=0)
    if part == 'helm':
        e = (np.linalg.norm(C - col['ember'], axis=1) < .3) | ((C[:, 0] > .6) & (C[:, 2] < .4)); C = mix(C, np.array([255, 176, 60]) / 255, .85 * ss(.45, .60, noise(P * 34)) * e); x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        for a, b in (((.100, 1.752), (.026, 1.684)), ((.084, 1.672), (.018, 1.612))): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((np.c_[x, z] - a) @ d) / (d @ d), 0, 1); r = np.linalg.norm(np.c_[x, z] - a - t[:, None] * d, axis=1); C = mix(C, np.array([190, 34, 20]) / 255, .30 * ss(.024, .010, r) * (y < -.03) * ~e)
        C = mix(C, col['steell'], .5 * ss(.62, .72, noise(P * [60, 60, 20])) * ~e * (C.max(1) > .15))
    return C


def blade_base(P, C):
    """剣は元の色で塗り直す(刃の範囲は位置で決まる)"""
    q = (np.c_[np.abs(P[:, 0]), P[:, 1], P[:, 2]] - S.O) @ S.R8; return np.where((q[:, 1] < -.21)[:, None], np.array(S.PALETTE['steel']) / 255, np.where((np.hypot(q[:, 0], q[:, 2]) < .028)[:, None], np.array(S.PALETTE['grip']) / 255, np.array(S.PALETTE['iron']) / 255))


detail, paint_sheet, sheets = S.detail, S.paint_sheet, lambda: S.sheets(None)
