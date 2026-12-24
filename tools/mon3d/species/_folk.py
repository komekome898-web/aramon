"""探検の村の人。役ごとの服と持ち物を ROLES の表で決め、体・顔・髪は human.py の共通部品から作る。
役を増やす: ROLES に1つ足し、folk_<役>.py を置いて build.py folk_<役> --tex 512。動かすのは real3d_village.js。"""
import numpy as np
import human as H
from sculpt import Part, Blade, rot, smoothstep as ss

ADULT, KID = ((0, 0, 1.36), (.84, .86, .86)), ((0, 0, 1.36), 1.02)
SKINS = {'fair': ((244, 205, 176), (214, 140, 116)), 'tan': ((222, 170, 130), (184, 110, 84)), 'ruddy': ((232, 178, 146), (206, 116, 92))}

# top=上着 low=ズボンかスカート shirt=袖と襟 trim=縁取り leather=帯・靴
ROLES = {
    'smith':    dict(sex='m', w=1.20, skin='tan', hair=(74, 50, 38), beard='full', cut='short', shirt=(196, 178, 146), top=(196, 178, 146), low=(70, 66, 74), trim=(156, 60, 44), apron=(116, 74, 46), sleeve=1.06, band=(168, 56, 44), tool='hammer', eye=(96, 70, 44)),
    'guard':    dict(sex='m', w=1.10, skin='fair', hair=(92, 62, 40), beard='none', cut='short', shirt=(128, 134, 146), top=(44, 82, 138), low=(76, 72, 78), trim=(222, 178, 84), sleeve=.84, tabard=1, hat='helm', tool='spear', eye=(66, 100, 140), glove=(92, 62, 42)),
    'merchant': dict(sex='m', w=1.12, skin='ruddy', hair=(120, 70, 38), beard='tache', cut='short', shirt=(240, 232, 212), top=(58, 116, 92), low=(108, 82, 62), trim=(220, 170, 76), sleeve=.84, vest=1, sash=(180, 58, 52), hat='cap', capc=(160, 50, 50), eye=(80, 110, 70)),
    'elder':    dict(sex='m', w=1.0, skin='fair', hair=(232, 230, 224), beard='long', cut='bald', shirt=(120, 92, 132), top=(120, 92, 132), low=(120, 92, 132), trim=(224, 190, 110), sleeve=.80, robe=1, shawl=(204, 192, 164), tool='staff', eye=(90, 100, 120)),
    'farmer':   dict(sex='m', w=1.06, skin='tan', hair=(156, 98, 50), beard='none', cut='short', shirt=(224, 206, 168), top=(224, 206, 168), low=(74, 96, 134), trim=(74, 96, 134), sleeve=.99, bib=1, hat='straw', eye=(74, 110, 74), basket=1, scarf=(196, 74, 54)),
    'villager': dict(sex='f', w=1.0, skin='fair', hair=(150, 84, 44), cut='long', shirt=(246, 240, 226), top=(66, 104, 150), low=(84, 128, 176), trim=(240, 214, 140), sleeve=.93, apron=(246, 240, 228), eye=(70, 130, 170), kerchief=(206, 84, 74)),
    'sweeper':  dict(sex='f', w=1.0, skin='ruddy', hair=(226, 180, 96), cut='braid', shirt=(248, 238, 220), top=(152, 62, 68), low=(178, 92, 78), trim=(246, 226, 180), sleeve=.93, apron=(222, 208, 172), eye=(96, 138, 84), tool='broom'),
    'child':    dict(sex='m', w=.98, skin='ruddy', hair=(196, 116, 52), beard='none', cut='messy', shirt=(244, 234, 208), top=(214, 140, 52), low=(94, 104, 82), trim=(120, 66, 40), sleeve=.99, vest=1, eye=(90, 140, 80), scarf=(80, 150, 140), kid=1),
}


def make(role):
    R = ROLES[role]; m, f = R['sex'] == 'm', R['sex'] == 'f'; g, W = R.get, R['w']; xf = KID if g('kid') else ADULT; base, flush = SKINS[R['skin']]; dark = lambda c, k=.62: tuple(int(v * k) for v in c)
    PALETTE = {'skin': base, 'hair': R['hair'], 'beard': R['hair'], 'shirt': R['shirt'], 'top': R['top'], 'low': R['low'], 'trim': R['trim'], 'leather': (96, 62, 40), 'sole': (52, 36, 28), 'buckle': (214, 170, 84), 'apron': g('apron', (200, 190, 170)), 'inn': dark(R['low'], .35),
               'steel': (172, 180, 192), 'wood': (134, 92, 56), 'straw': (226, 190, 110), 'broom': (206, 164, 80), 'band': g('band') or g('kerchief') or g('scarf') or g('sash') or R['trim'], 'cap': g('capc', R['trim']), 'shawl': g('shawl', (200, 190, 170)), 'glove': g('glove', base), 'fruit': (206, 66, 46), 'wicker': (184, 136, 74), 'leafy': (120, 168, 66)}
    BONES = {**H.BONES, 'jaw': ('head', (0, -.06, 1.44), (0, -.18, 1.40))}
    BONES['tool'] = ('handR', (-.412, -.06, .725), (-.412, -.30, .725))
    if f: BONES.update(skirt=('hips', (0, .02, .86), (0, .02, .30)), hair1=H.HAIR['hair1'], hair2=H.HAIR['hair2'])
    BONE_XF = {'head': xf, 'jaw': xf}; BONE_R = {**H.BONE_R, 'jaw': .06}
    if f: BONE_XF['hair1'] = xf

    def torso():
        p = Part('top', voxel=.0062, tris=1000 if f else 900, soft=.0016); p.bones = ['hips', 'spine', 'chest', 'neck', 'clav'] + (['skirt', 'thigh'] if f or g('robe') else ['thigh'])
        neckr = .050 if m else .042
        p.chain([(0, .025, 1.20, neckr + .012), (0, .012, 1.30, neckr), (0, 0, 1.42, neckr)], k=.02, mat='skin')
        if m:
            rows = [(1.262, .085, .062, .02), (1.225, .155 * W, .082, .02), (1.14, .172 * W, .105, .010), (1.02, .150 * W, .100, .010), (.92, .146 * W, .102, .012), (.86, .152 * W, .106, .014)]
            H.stack(p, rows, n=18, mat='top', k=.035)
            for s in (1,): p.cone((.09, .02, 1.225), (.182 * (W * .5 + .5), .02, 1.198), .060, .062, k=.03, mat='shirt' if g('vest') or g('bib') or g('tabard') else 'top', mirror=True)
            if g('robe'):
                H.stack(p, [(.90, .150, .110, .014), (.70, .178, .135, .016), (.40, .222, .180, .02), (.12, .268, .232, .024)], n=18, mat='low', k=.03); p.box((0, 0, -.42), (1, 1, .5), round=.001, k=.004, cut=True, mat='inn')
                H.stack(p, [(1.325, .092, .088, .015), (1.26, .170, .112, .02), (1.17, .206, .128, .016), (1.10, .222, .140, .014)], n=9, mat='shawl', k=.015)
            else:
                z1 = .60 if g('tabard') else .68 if not g('bib') else .80
                H.stack(p, [(.88, .150 * W, .106, .014), ((.88 + z1) / 2, .166 * W, .122, .014), (z1, .180 * W, .134, .016)], n=9, mat='low' if g('bib') else 'top', k=.03); p.box((0, 0, z1 - .52), (1, 1, .5), round=.001, k=.006, cut=True, mat='inn')
        else:
            H.stack(p, [(1.245, .080, .058, .02), (1.205, .128, .080, .018), (1.12, .134, .104, .004), (1.05, .112, .088, .008), (.985, .098, .080, .012), (.93, .112, .090, .014)], n=16, mat='top', k=.03)
            p.ball((.052, -.052, 1.120), (.058, .050, .056), k=.035, mat='top', mirror=True)
            H.stack(p, [(.955, .108, .088, .014), (.86, .160, .140, .016), (.66, .215, .190, .02), (.42, .262, .232, .024), (.17, .296, .262, .028)], n=22, mat='low', k=.03)
            p.ball((0, .025, .02), (.262, .232, .42), k=.006, cut=True, mat='inn'); p.box((0, 0, -.36), (1, 1, .5), round=.001, k=.004, cut=True, mat='inn')
            p.cone((.075, .02, 1.222), (.172, .02, 1.200), .050, .052, k=.03, mat='shirt', mirror=True)
        return p

    def sleeves():
        p = Part('sleeve', voxel=.0058, tris=520, soft=.0016); p.bones = ['clav', 'arm', 'fore', 'hand']; z0, d = R['sleeve'], .018 if m else .014
        p.chain(H.fat(H.part_of(H.ARM, .79, 1.02), .010 * W if m else 0), k=.01, mat='skin', mirror=True)
        if z0 < .9:
            p.chain([(*q[:3], q[3] + d + (.012 * ss(1.0, .84, q[2]) if not g('tabard') else -.002) + (.035 * ss(1.0, .80, q[2]) if g('robe') else 0)) for q in H.part_of(H.ARM, z0, 1.20)], k=.012, mat='shirt', mirror=True)
        else:
            p.chain(H.fat(H.part_of(H.ARM, z0, 1.20), d + .012), k=.012, mat='shirt', mirror=True); q = H.part_of(H.ARM, z0, z0 + .03)[-1]; p.ball(q[:3], (q[3] + .030, q[3] + .030, .020), rot(0, -32, 0), k=.008, mat='shirt', mirror=True)     # まくった袖の折り返し
        if f: p.ball((.205, .022, 1.165), (.062, .066, .060), k=.03, mat='shirt', mirror=True)
        return p

    def hands():
        p = Part('hand', voxel=.0036, tris=420); p.bones = ['fore', 'hand']; mt = 'glove' if g('glove') else 'skin'
        p.chain(H.part_of(H.ARM, .775, .83, .012 if g('glove') else .002), k=.01, mat=mt, mirror=True); H.hand(p, mt, 1.18 if m else 1.02, fist=bool(g('tool')))
        return p

    def legs():
        p = Part('leg', voxel=.0058, tris=560, soft=.002); p.bones = ['hips', 'thigh', 'shin', 'foot']; mt = 'skin' if f else 'low'; bt = .20 if g('robe') else .30 if m else .24
        top = .34 if g('robe') else .80 if g('bib') else .66 if g('tabard') else .74
        if not f: p.chain([(*q[:3], q[3] + .012 + .010 * ss(.45, .32, q[2])) for q in H.part_of(H.LEG, .26, top)], k=.03, mat='low', mirror=True)
        else: p.chain(H.part_of(H.LEG, .20, .36), k=.03, mat='shirt', mirror=True)
        p.chain([(.120, .028, .10, .046), (.118, .020, .20, .054), (.117, .014, bt, .066 if m else .056)], n=4, k=.012, mat='leather', mirror=True); p.chain([(.117, .014, bt - .012, .071 if m else .060), (.117, .014, bt + .012, .072 if m else .061)], n=2, k=.006, mat='trim' if f else 'leather', mirror=True)
        p.ball((.120, .020, .062), (.050, .058, .054), k=.03, mat='leather', mirror=True); p.ball((.123, -.062, .048), (.050, .080, .042), k=.035, mat='leather', mirror=True); p.ball((.122, -.030, .012), (.054, .114, .018), k=.006, mat='sole', mirror=True); p.box((0, 0, -.5), (1, 1, .5), round=.001, k=.003, cut=True, mat='sole')
        return p

    def head():
        p = Part('head', voxel=.0042, tris=980, bone='head'); p.xf = xf; j = 1.10 if m and not g('kid') else 1.0
        H.face_shape(p, jaw=j); kid = bool(g('kid'))
        if m and not kid:
            p.ball((0, -.128, 1.392), (.062, .042, .034), k=.05); p.cone((-.070, -.178, 1.548), (.070, -.178, 1.548), .017, .017, k=.03)          # 角ばったあご・まゆの骨
            p.chain([(0, -.190, 1.532, .012), (0, -.216, 1.480, .017), (0, -.222, 1.462, .020)], n=4, k=.016); p.ball((.016, -.200, 1.456), (.013, .014, .010), k=.010, mirror=True)
        else: p.chain([(0, -.190, 1.505, .007), (0, -.208, 1.466, .011)], n=3, k=.014); p.ball((.009, -.196, 1.460), (.008, .009, .007), k=.008, mirror=True)
        p.ball((.105, -.140, 1.445), (.036, .030, .030), k=.035, mirror=True); p.ball((0, -.176, 1.412), (.030, .014, .008), k=.012); p.ball((0, -.172, 1.399), (.024, .014, .008), k=.012)     # ほほ・くちびる
        p.ball((.080, -.218, 1.496), (.044, .020, .030), k=.022, cut=True, mirror=True); p.ball((.078, -.140, 1.492), (.052, .052, .046), k=.012, mirror=True)      # 目のくぼみと、まぶたのふくらみ
        p.ball((.198, .010, 1.490), (.017, .034, .046), rot(0, 8, -18), k=.012, mirror=True); p.ball((.212, -.004, 1.492), (.008, .018, .028), rot(0, 8, -18), k=.006, cut=True, mat='skin', mirror=True)
        return p

    def hairs():
        p = Part('hair', voxel=.0050, tris=1100, soft=.002); p.bones = ['head'] + (['hair1'] if f else []); p.xf = xf; L = lambda pts, w=.045, h=.016, **k: H.lock(p, pts, w, h, **k)
        c = R['cut']; flat = {'straw': 1.70, 'cap': 1.735, 'helm': 1.74}.get(g('hat'))
        if c == 'bald':
            for a in (70, 95, 120, 145, 170): L([(a, 1.62, .004), (a + 4, 1.54, .020), (a + 6, 1.43, .012)], .050, .020)
            return p
        H.cap(p, open_z=1.44 if m else 1.42, w=.160 if m else .156, h=.200)
        if c == 'short':
            for a, b, z in ((-34, -44, 1.630), (-12, -26, 1.640), (12, 4, 1.632), (32, 34, 1.638)): L([(a * .5, 1.775, .010), (a, 1.72, .022), (b, z, .012)], .050, .018, mirror=False)
            for a in (66, 78): L([(a - 6, 1.70, .010), (a, 1.58, .012), (a + 2, 1.47, .004)], .036, .014)
            for a in (100, 122, 145, 168): L([(a, 1.72, .008), (a, 1.56, .018), (a + 3, 1.40, .000)], .052, .020)
            if flat: p.box((0, 0, flat + .5), (1, 1, .5), round=.001, k=.004, cut=True, mat='hair')      # 帽子の中は平らにして突き抜けさせない
        elif c == 'messy':
            for i, (a, b, z) in enumerate(((-52, -70, 1.60), (-30, -46, 1.585), (-8, -20, 1.610), (12, 18, 1.580), (34, 46, 1.595), (54, 72, 1.60))): L([(a * .5, 1.780, .016), (a, 1.72, .036), (b, z, .016)], .044, .020, mirror=False)
            for a in (84, 104, 126, 148, 170): L([(a, 1.74, .014), (a + 2, 1.58, .034), (a + 9, 1.42, .030)], .050, .022)
            for a, e in ((20, .06), (-40, .07), (120, .07), (-130, .06), (170, .05)): L([(a, 1.76, .006), (a + 16, 1.79, .040), (a + 34, 1.80, .02 + e)], .040, .018, mirror=False)
        else:
            for a, b, z in ((6, 30, 1.60), (14, 48, 1.565), (-6, -28, 1.605), (-16, -46, 1.570)): L([(a, 1.785, .012), ((a + b) / 2, 1.70, .026), (b, z, .012)], .050, .018, mirror=False)
            L([(58, 1.74, .012), (68, 1.58, .022), (70, 1.44, .020), (66, 1.33, .008)], .034, .016)
            if c == 'long':
                for a, z in ((88, 1.08), (108, 1.00), (130, .96), (152, .94), (174, .95)): L([(a, 1.72, .012), (a, 1.54, .026), (a + 2, 1.30, .022), (a - 4, z, .004)], .056, .024, n=22)
            else:
                for a in (92, 114, 136, 158, 178): L([(a, 1.72, .010), (a, 1.54, .022), (min(a + 6, 179), 1.38, .000)], .056, .022)
                for i in range(6): t = i / 5; p.ball((.200 - .030 * t, .030 - .105 * t, 1.400 - .062 * i), (.034 - .010 * t, .032 - .008 * t, .042), rot(0, 26 if i % 2 else -26, 0), k=.008, mat='hair', mirror=True)
                p.ball((.168, -.082, 1.045), (.017, .017, .016), k=.004, mat='band', mirror=True); p.cone((.168, -.082, 1.035), (.166, -.086, .97), .020, .006, k=.008, mat='hair', mirror=True)
        return p

    def beard():
        p = Part('beard', voxel=.0046, tris=560, soft=.002, bone='head'); p.xf = xf; b = R['beard']; B = lambda a, q, wa, wb, h=.018, n=(0, -1, .2): p.add(Blade(a, q, wa, wb, h, h * .5, n), k=.008, mat='beard', mirror=abs(a[0]) > 1e-6)
        if b in ('full', 'long'):
            ln = .11 if b == 'full' else .34; p.ball((0, -.110, 1.392), (.122, .092, .052), k=.02, mat='beard'); p.ball((0, -.200, 1.418), (.040, .040, .013), k=.008, cut=True, mat='beard')
            for i, x in enumerate((0, .030, .060, .092, .120)): B((x, -.180 + x * x * 5, 1.394 + x * .30), (x * .62, -.180 + x * x * 3, 1.394 - ln * (1 - x * 3.4) - .03), .030, .010, .024)
            for a in ((.150, -.050, 1.50), (.140, -.085, 1.45)): B(a, (.108, -.128, 1.385), .026, .024, .020)
        if b != 'none':
            for i in range(2): B((.004 + i * .024, -.205 + i * .010, 1.437 - i * .003), (.034 + i * .026, -.190 + i * .018, 1.420 + (.010 if b == 'tache' else -.012) * i), .016, .010 - i * .004, .014, (0, -1, .3))
            if b == 'tache': B((.056, -.176, 1.428), (.086, -.150, 1.452), .010, .002, .010)
        return p

    def wear():      # 帯・前かけ・襟・ボタン。上着の上に重ねる
        p = Part('wear', voxel=.0050, tris=900, soft=.0012); p.bones = ['hips', 'spine', 'chest'] + (['skirt', 'thigh'] if f or g('robe') else ['thigh'])
        zb, rx, ry = (.955, .114, .094) if f else (.905, .158 * W, .113)
        H.stack(p, [(zb + .020, rx + .012, ry + .012, .012), (zb - .020, rx + .012, ry + .012, .013)], n=4, mat='band' if g('sash') else 'leather', k=.004); p.box((0, .013 - ry - .016, zb), (.024, .010, .024), round=.005, k=.002, mat='buckle' if not g('sash') else 'band')
        if g('sash'): p.add(Blade((rx * .72, -.082, zb), (rx * .86, -.085, zb - .20), .030, .040, .010, .007, (.5, -1, 0)), k=.004, mat='band'); p.ball((rx * .72, -.080, zb), (.026, .020, .022), k=.006, mat='band')
        if g('apron') and f:
            for i in range(-3, 4):
                a = i * .19; q = lambda r, z, y: (np.sin(a) * r[0], y - np.cos(a) * r[1], z)
                for (r0, z0, y0), (r1, z1, y1) in zip([((.122, .102), .95, .014), ((.180, .160), .86, .016), ((.237, .212), .66, .02)], [((.180, .160), .86, .016), ((.237, .212), .66, .02), ((.284, .254), .42, .024)]): p.add(Blade(q(r0, z0, y0), q(r1, z1, y1), r0[0] * .135, r1[0] * .135, .008, .008, (np.sin(a), -np.cos(a), .1)), k=.006, mat='apron')
            p.ball((.030, .112, .965), (.040, .016, .026), rot(0, -20, 0), k=.006, mat='apron', mirror=True); p.add(Blade((.012, .112, .95), (.040, .180, .74), .016, .024, .007, .006, (0, 1, .2)), k=.004, mat='apron', mirror=True)
        elif g('apron'):
            for x in (-.09, -.045, 0, .045, .09):
                y = lambda r: .010 - r * np.sqrt(1 - (x / (.185 * W)) ** 2)
                for (z0, r0), (z1, r1) in zip([(1.17, .118), (.95, .120), (.80, .130)], [(.95, .120), (.80, .130), (.46, .152)]): p.add(Blade((x * .80 if z0 > 1 else x * 1.15, y(r0), z0), (x * 1.15 if z1 > .9 else x * 1.4, y(r1), z1), .032, .040, .009, .009, (x * 2, -1, 0)), k=.008, mat='apron')
            p.chain([(.075, -.100, 1.165, .011), (.095, -.055, 1.262, .011), (.060, .060, 1.285, .011)], n=4, k=.004, mat='leather', mirror=True); p.box((.075, -.118, .72), (.040, .010, .034), round=.006, k=.004, mat='leather')
        if g('vest'):
            for z in (1.15, 1.07, .99): p.ball((.022, -.100 - .003 * (z < 1.1), z), (.010, .007, .010), k=.001, mat='buckle', mirror=True)
        if g('bib'):
            H.stack(p, [(1.00, .162 * W, .114, .010), (.87, .166 * W, .118, .012)], n=5, mat='low', k=.01)
            for x in (-.055, 0, .055): p.add(Blade((x, -.108, 1.13), (x, -.106, .95), .034, .034, .010, .010, (x, -1, 0)), k=.008, mat='low')
            p.chain([(.072, -.108, 1.120, .014), (.092, -.070, 1.232, .014), (.090, .030, 1.292, .014), (.060, .128, 1.15, .014), (.045, .126, .95, .014)], n=5, k=.004, mat='low', mirror=True); p.ball((.072, -.122, 1.115), (.013, .008, .013), k=.001, mat='buckle', mirror=True)
        if g('scarf') or g('kerchief') and not f: p.ball((0, .004, 1.292), (.082, .078, .030), k=.008, mat='band'); p.ball((.010, -.088, 1.268), (.024, .018, .022), k=.008, mat='band'); p.add(Blade((.004, -.092, 1.262), (-.030, -.112, 1.16), .020, .030, .008, .005, (0, -1, .1)), k=.004, mat='band'); p.add(Blade((.016, -.092, 1.262), (.040, -.108, 1.18), .018, .024, .008, .005, (0, -1, .1)), k=.004, mat='band')
        if f or g('vest'): p.add(Blade((.056, -.030, 1.280), (.020, -.090 if m else -.076, 1.222), .022, .026, .009, .008, (.4, -1, .6)), k=.004, mat='shirt', mirror=True); p.chain([(0, .062, 1.285, .022), (.050, .030, 1.292, .020), (.058, -.020, 1.284, .016)], n=4, k=.006, mat='shirt', mirror=True)
        if f:
            for z in (1.075, 1.035, .995): p.chain([(-.026, -.088 - .24 * (z - .99), z + .016, .0045), (.026, -.090 - .24 * (z - .99), z - .010, .0045)], n=2, k=.001, mat='trim'); p.chain([(.026, -.088 - .24 * (z - .99), z + .016, .0045), (-.026, -.090 - .24 * (z - .99), z - .010, .0045)], n=2, k=.001, mat='trim')
        if g('tabard'):
            p.cone((.150, .02, 1.232), (.215, .02, 1.196), .066, .058, k=.01, mat='steel', mirror=True); H.stack(p, [(1.285, .082, .076, .014), (1.255, .104, .088, .016)], n=4, mat='steel', k=.01)
            p.add(Blade((.13, -.075, .90), (-.02, -.120, .90), .012, .012, .008, .008, (0, -1, 0)), k=.002, mat='leather'); p.box((.165 * W, -.01, .82), (.020, .044, .050), round=.012, k=.004, mat='leather')
        if g('robe'): p.ball((0, -.128, 1.160), (.020, .010, .020), k=.002, mat='buckle')
        return p

    def hat(plume=False):
        p = Part('plume' if plume else 'hat', voxel=.0054, tris=120 if plume else 620, soft=.0014, bone='head', only=plume); p.xf = xf; k = g('hat')
        if k == 'straw':
            p.ball((0, .010, 1.690), (.190, .190, .130), k=.01, mat='straw'); p.ball((0, .010, 1.690), (.360, .350, .018), rot(5, 0, 0), k=.03, mat='straw'); H.stack(p, [(1.728, .190, .190, .010), (1.702, .196, .196, .010)], n=3, mat='band', k=.004)
        elif k == 'helm':
            p.ball((0, .010, 1.640), (.236, .238, .190), k=.01, mat='steel'); p.ball((0, .010, 1.632), (.300, .305, .026), rot(4, 0, 0), k=.02, mat='steel'); p.ball((0, -.03, 1.46), (.21, .28, .165), k=.006, cut=True, mat='leather')
            p.chain([(0, -.222, 1.68, .012), (0, -.12, 1.80, .013), (0, .06, 1.826, .013), (0, .20, 1.72, .012)], n=5, k=.006, mat='buckle'); p.chain([(.205, .010, 1.60, .012), (.180, -.040, 1.48, .011), (.090, -.110, 1.368, .010), (0, -.128, 1.350, .010)], n=4, k=.004, mat='leather', mirror=True)
        elif k == 'cap':
            if not plume: p.ball((0, .020, 1.735), (.244, .240, .088), rot(6, 0, 0), k=.02, mat='cap'); H.stack(p, [(1.704, .220, .222, .008), (1.672, .226, .228, .008)], n=4, mat='trim', k=.006)
            p.chain([(.18, -.10, 1.72, .012), (.25, -.03, 1.80, .024), (.27, .10, 1.86, .018), (.25, .20, 1.85, .003)], n=4, k=.004, mat='shirt') if plume else None
        elif g('kerchief'): H.stack(p, [(1.808, .110, .110, .034), (1.765, .186, .182, .030), (1.700, .234, .220, .026), (1.655, .246, .226, .034)], n=9, mat='band', k=.02); p.ball((0, .235, 1.600), (.042, .026, .030), k=.01, mat='band'); p.add(Blade((.010, .235, 1.60), (.060, .270, 1.46), .026, .034, .010, .006, (0, 1, 0)), k=.004, mat='band', mirror=True)
        elif g('band'): H.stack(p, [(1.672, .221, .222, .008), (1.632, .226, .228, .008)], n=4, mat='band', k=.006); p.add(Blade((.02, .235, 1.65), (.06, .275, 1.50), .020, .026, .009, .006, (0, 1, 0)), k=.004, mat='band', mirror=True)
        return p

    def tool():
        k = g('tool'); p = Part('tool', voxel=.0056, tris=700 if k == 'hammer' else 360, bone='tool', only='R'); x, y, z = .412, -.062, .722; rod = lambda a, b, r, mt='wood': p.cone(a, b, r, r, k=.003, mat=mt)
        if k == 'hammer': p.chain([(x, y + .12, z, .025), (x, y - .10, z, .024), (x, y - .33, z, .024)], n=4, k=.004, mat='wood'); p.box((x, y - .30, z), (.044, .046, .088), round=.012, k=.004, mat='steel')
        if k == 'spear': rod((x, y, z - .70), (x, y, z + 1.18), .014); p.add(Blade((x, y, z + 1.17), (x, y, z + 1.25), .020, .042, .012, .014, (0, 1, 0)), k=.004, mat='steel'); p.add(Blade((x, y, z + 1.25), (x, y, z + 1.44), .042, .002, .014, .003, (0, 1, 0)), k=.004, mat='steel'); p.cone((x, y, z + 1.12), (x, y, z + 1.17), .020, .020, k=.002, mat='buckle')
        if k == 'staff': p.chain([(x, y, z - .70, .014), (x, y, z, .016), (x, y, z + .42, .017), (x, y + .02, z + .56, .020), (x, y - .035, z + .66, .018), (x, y - .09, z + .60, .014), (x, y - .07, z + .53, .010)], n=5, k=.004, mat='wood')
        if k == 'broom':
            rod((x, y, z - .42), (x, y, z + .62), .013); p.ball((x, y, z - .44), (.046, .034, .040), k=.01, mat='band')
            for i in range(-3, 4): p.add(Blade((x + i * .010, y, z - .45), (x + i * .032, y, z - .70 + abs(i) * .008), .018, .022, .026, .018, (0, 1, 0)), k=.004, mat='broom')
        return p

    def basket():
        p = Part('basket', voxel=.0060, tris=760, bone='spine', only=True); c = (0, -.290, .86); p.cone((c[0], c[1], c[2]), (c[0], c[1], c[2] + .17), .125, .165, k=.004, mat='wicker'); p.cone((0, c[1], c[2] + .10), (0, c[1], c[2] + .24), .135, .150, k=.004, cut=True, mat='wicker')
        for i in range(24): a, b = i * np.pi / 12, (i + 1) * np.pi / 12; p.cone((np.cos(a) * .166, c[1] + np.sin(a) * .166, c[2] + .17), (np.cos(b) * .166, c[1] + np.sin(b) * .166, c[2] + .17), .015, .015, k=.002, mat='wicker')
        return p

    def fruits():
        p = Part('fruit', voxel=.0070, tris=420, bone='spine', only=True, soft=.004); c = (0, -.290, .86)
        for i in range(6): a = i * np.pi / 3; p.ball((np.cos(a) * .085, c[1] + np.sin(a) * .085, c[2] + .165), .050, k=.001, mat=('fruit', 'buckle', 'fruit', 'leafy', 'fruit', 'buckle')[i])
        p.ball((0, c[1], c[2] + .20), .052, k=.001, mat='fruit'); return p

    def parts():
        out = [torso(), sleeves(), hands(), legs(), head(), hairs(), wear()]
        if g('beard', 'none') != 'none': out.append(beard())
        if g('hat') or g('kerchief') or g('band'): out.append(hat())
        if g('hat') == 'cap': out.append(hat(True))
        if g('tool'): out.append(tool())
        if g('basket'): out += [basket(), fruits()]
        return out

    def displace(part, P, N):
        x, y, z = P.T; a = np.arctan2(x, -(y - .02))
        if part in ('top', 'wear') and (f or g('robe')): u = ss(.92, .35, z) * 1; return u * (.016 * np.sin(a * 11 + 1.6 * np.sin(z * 5)) + .006 * np.sin(a * 23))
        if part == 'top' and m: return .006 * np.sin(a * 9 + z * 16) * ss(1.0, .75, z) + .0035 * np.sin(z * 62 + 2.2 * np.sin(a * 2)) * ss(.14, .03, np.abs(z - .97))
        if part == 'sleeve': return .0042 * np.sin(z * 82 + 3 * np.sin(a * 3)) * ss(.10, .02, np.minimum(np.abs(z - 1.0), np.abs(z - R['sleeve'] - .05)))
        if part == 'leg' and m: return .0020 * np.sin(z * 88 + 2 * a) * ss(.12, .03, np.minimum(np.abs(z - .44), np.abs(z - .33)))
        return np.zeros(len(P))

    def detail(part, HP, HN, Scales, noise):
        cloth = part in ('top', 'sleeve', 'wear')
        def fn(q):
            if part in ('hair', 'beard'): return (*H.strands(q, noise), np.full(len(q), .55))
            if part == 'tool': n = noise(q * [70, 70, 9]); return n * .002, .82 + .18 * n, .5 + .4 * n, np.full(len(q), .7)
            if part == 'basket' or part == 'hat' and g('hat') == 'straw': a = np.arctan2(q[:, 0], q[:, 1]); n = np.sin(a * 46 + np.pi * (np.floor(q[:, 2] / .020) % 2)) * np.abs(np.sin(q[:, 2] * 157)) if part == 'basket' else np.sin(np.hypot(q[:, 0], q[:, 1]) * 300) * .6 + np.sin(a * 60) * .3; return n * .0022, .86 + .14 * n, .5 + .3 * n, np.full(len(q), .8)
            n = noise(q * 26); w = np.sin(q[:, 0] * 520) * np.sin(q[:, 2] * 520) if cloth else 0; return n * .0022 + w * .00035, .90 + .10 * n, .5 + .25 * (n - .5), np.full(len(q), .8)
        return fn

    col, mix = H.mixer(PALETTE); rgb = lambda *c: np.array(c) / 255; near = lambda C, k, t=.16: np.linalg.norm(C - col[k], axis=1) < t

    def paint(part, P, N, C, noise):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; a = np.arctan2(P[:, 0], -(y - .02)); n = noise(P * 9)
        if part == 'head':
            C = mix(C, np.array(flush) / 255, .34 * ss(.055, .012, np.hypot(x - .108, (z - 1.448) * 1.25)) * (y < -.05) + .30 * ss(.030, .008, np.hypot(x, z - 1.462)) * (y < -.18) + (.06 if f or g('kid') else .16) * ss(.10, .5, N[:, 2] * -1) + .4 * ss(.185, .205, x)); kid = bool(g('kid')); hc = R['hair']; wm = f or kid
            C = mix(C, np.array(flush) / 255 * .80, .45 * ss(.050, .020, np.hypot(x - .080, (z - 1.528) * 1.7)) * (y < -.05))
            C = H.look(P, C, mix, R['eye'], dark(R['eye'], .42), lash=(58, 34, 28), white=(250, 246, 240), x0=.078, z0=1.490, w=.040 if wm else .034, top=.030 if wm else .019, bot=.024 if wm else .015, iw=.0225 if wm else .0165, ih=.030 if wm else .021, wing=.014 if f else 0, th=.0058 if wm else .0046, low=.30,
                       brow=(1.556 if wm else 1.545, .04 if f else .10, .0042 if wm else .0085, .042, dark(hc, .72) if role != 'elder' else (222, 218, 210)), mouth=None, nose=None)
            lip = rgb(196, 92, 88) if f else np.array(flush) / 255 * .86; C = mix(C, lip, (.85 if f else .55) * ss(1.1, .7, np.hypot(x / .029, (z - 1.406) / .0125)) * (y < -.12)); C = mix(C, lip * .45, ss(.0024, .0010, np.abs(z - 1.4055 - 7 * x * x)) * ss(.034, .028, x) * (y < -.12))
            C = mix(C, np.array(flush) / 255 * .55, .8 * ss(.0070, .0030, np.hypot(x - (.0125 if m and not kid else .008), (z - (1.449 if m and not kid else 1.4555)) * 1.3)) * (y < -.17))
            if kid or role == 'sweeper':
                for fx, fz in ((.100, 1.452), (.122, 1.462), (.112, 1.438), (.086, 1.446)): C = mix(C, np.array(flush) / 255 * .8, .5 * ss(.0052, .0028, np.hypot(x - fx, z - fz)) * (y < -.05))
            if role == 'elder': C = mix(C, np.array(flush) / 255 * .8, .5 * ss(.0022, .0010, np.abs(z - 1.590 - .012 * np.cos(x * 30))) * ss(.085, .06, x) * (y < -.10) + .45 * ss(.0020, .0010, np.abs((z - 1.490) - (x - .124) * .5)) * ss(.112, .118, x) * ss(.150, .140, x) * (y < 0))
            if role in ('smith', 'guard', 'merchant'): C = mix(C, np.array(R['hair']) / 255, .22 * ss(1.455, 1.42, z) * ss(-.02, -.10, y) * ss(.040, .055, np.hypot(x, (z - 1.408) * 1.6)))      # ひげのそり跡
            return C
        if part in ('hair', 'beard'):
            hc = R['hair']; q = near(C, 'band') if f and R['cut'] == 'braid' else np.zeros(len(P), bool); H1 = H.hairpaint(P, N, C, noise, mix, dark(hc, .55), tuple(min(255, int(v * 1.18 + 10)) for v in hc), tuple(min(255, int(v * 1.32 + 24)) for v in hc) if part == 'hair' else None); return np.where(q[:, None], C, H1)
        C = C * (1 + .13 * (n - .5))[:, None]; under = ss(.1, -.8, N[:, 2]); C = mix(C, C * .62, .5 * under)
        if part == 'top':
            zl = .17 if f else .12 if g('robe') else .60 if g('tabard') else .68
            if not g('bib'):
                skirt = ~near(C, 'inn', .10) & (z < .55 if f or g('robe') else z < zl + .09); C = np.where((skirt & (np.abs(z - zl - .050) < .013))[:, None], col['trim'], C); C = np.where((skirt & (np.abs(z - zl - .080) < .004))[:, None], col['trim'], C)
                if f or g('robe'): d = np.abs(((a * 13 / np.pi) % 1) - .5) * .13 + np.abs(z - zl - .125); C = np.where((skirt & (d < .026) & (d > .012))[:, None], col['trim'], C)
            if f or g('robe'): C = mix(C, C * .60, .55 * ss(.2, -.9, np.sin(a * 11 + 1.6 * np.sin(z * 5))) * ss(.92, .45, z))
            if g('vest'): op = (x < .030 + .10 * ss(1.08, 1.24, z)) & (y < 0) & (z > .90); C = np.where(op[:, None], col['shirt'] * (1 - .16 * ss(.02, .0, .030 + .10 * ss(1.08, 1.24, z) - x))[:, None], C); C = mix(C, col['trim'], ss(.006, .003, np.abs(x - .034 - .10 * ss(1.08, 1.24, z))) * (y < 0) * (z > .90))
            if g('tabard'):
                C = mix(C, col['trim'], ss(.006, .003, np.abs(x - .135)) * (y < .0) * (z < 1.2)); u, v = x / .055, (z - 1.09) / .070; sh = np.maximum(np.maximum(u, v), .75 * u - v * .95); C = np.where(((sh < 1) & (y < 0))[:, None], col['trim'], C); C = np.where(((sh < .80) & (y < 0))[:, None], rgb(188, 48, 46), C); C = np.where((((np.minimum(u, np.abs(v)) < .16) & (sh < .80)) & (y < 0))[:, None], rgb(246, 240, 224), C)
            if role == 'smith': C = mix(C, rgb(120, 92, 70), .35 * ss(.45, .7, n))
            if f: C = mix(C, col['shirt'], (z > 1.165) * (x < .085) * (y < 0))
            return C
        if part == 'sleeve':
            if g('tabard'): q = np.sin(a * 40) * np.sin(z * 260); C = mix(C, C * .55, .6 * ss(-.1, .4, q))
            if g('robe'): C = mix(C, col['trim'], (np.abs(z - .815) < .010) * 1.0)
            return C
        if part == 'leg':
            C = mix(C, C * .55, .5 * ss(.10, .0, z) * near(C, 'leather', .22)); lace = (np.abs(((z * 26) % 1) - .5) < .12) & (z > .09) & (z < .24) & (np.abs(x - .118) < .024) & (y < .0); return np.where(lace[:, None], col['buckle'] * .8, C)
        if part == 'wear':
            if g('apron') and f: ap = near(C, 'apron', .30); C = np.where((ap & (np.abs(z - .47) < .010))[:, None], col['trim'] if role == 'villager' else col['top'], C); C = mix(C, C * .74, .5 * ap * ss(.0, -.9, np.sin(a * 22)))
            elif g('apron'): st = near(C, 'apron', .2) & ((np.abs(x - .118) < .003) | (np.abs(z - .49) < .003)); C = np.where(st[:, None], col['apron'] * 1.5, C); C = mix(C, rgb(52, 36, 30), .45 * ss(.52, .74, n) * near(C, 'apron', .3))
            return C
        if part == 'hat' and g('hat') == 'straw': r = np.hypot(P[:, 0], y); return mix(C, C * .74, .45 * ss(.2, .8, np.sin(r * 300)) + .4 * under)
        if part == 'hat' and g('kerchief'): u = P[:, 0] * 22; v = z * 22; d = np.hypot((u % 1) - .5, (v % 1) - .5); return np.where((d < .16)[:, None], rgb(250, 236, 214), C)
        if part == 'tool': return mix(C, C * .7, .6 * ss(.4, .7, noise(P * [60, 60, 7])) * near(C, 'wood', .25))
        if part == 'basket': return mix(C, C * .66, .5 * ss(-.2, .8, -np.sin(np.arctan2(P[:, 0], y + .29) * 46 + np.pi * (np.floor(z / .020) % 2))) * near(C, 'wicker', .3))
        return C

    return dict(NAME='folk_' + role, MOTION='biped', CRISP=True, EXTRA={}, PALETTE=PALETTE, BONES=BONES, BONE_R=BONE_R, BONE_XF=BONE_XF, SHADE=(.72, .60, .56), TEXEL={'head': 3.4, 'hair': 1.0, 'beard': 1.1, 'top': 1.0, 'wear': 1.2, 'sleeve': .8, 'leg': .8, 'hand': .8, 'hat': 1.0, 'tool': .7, 'basket': .9},
                parts=parts, sheets=lambda: [], displace=displace, detail=detail, paint=paint)
