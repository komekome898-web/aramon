"""黒衣の大剣使い。右肩に担ぐ大剣、銀の板金、左肩の小さな羽の仲間。"""
import numpy as np
from scipy.spatial import cKDTree
from sculpt import Part, Blade, rot, smoothstep as ss, tuft
from dullahan import Armour, mix, unit
from guts_ssr_v1 import BONES as BASE, BONE_R, face as base_face

NAME = 'guts_ssr'
MOTION = 'greatsword'
CRISP = True
EXTRA = {'glow': .22, 'dim': .73, 'bound': 1.95}
SHADE = (.29, .26, .25)
PALETTE = {
    'skin': (181, 125, 92), 'hair': (18, 17, 17), 'cloth': (35, 32, 31),
    'steel': (148, 144, 142), 'dark': (45, 41, 40), 'gold': (190, 146, 79),
    'lining': (16, 14, 15), 'hide': (60, 40, 32), 'suede': (127, 107, 89),
    'wing': (190, 210, 231), 'blue': (36, 120, 172), 'silk': (182, 122, 87)
}
TEXEL = {'head': 3.45, 'hair': 1.1, 'cape': 1.13, 'blade': 1.02,
         'collar': 1.05, 'breast': 1.14, 'belt': 1.22, 'sprites': 2.35,
         'padding': .48, 'legsL': .95, 'legsR': .84, 'grip': 1.12,
         'spikes': .93, 'chain': .66, 'sleeve': .7, 'swordarm': .66}

# 右腕は曲げた状態が基準。右側専用の部品はビルダーで反転される。
SH = np.array([.225, .066, 1.432])
EL = np.array([.377, .088, 1.237])
WR = np.array([.402, -.169, 1.411])
PALM = np.array([.421, -.222, 1.471])
AX = unit([-1, .794, .283])
UP = unit(np.cross(AX, [0, -1, 0]))
FLAT = np.cross(UP, AX)
LS = np.array([.228, .01, 1.432])
LE = np.array([.307, .082, 1.117])
LW = np.array([.280, .225, .824])
TURN = rot(48)
REV = np.array([-1, 1, 1])


# 左足を半歩前に出す。両足の靴底は水平に保つ。
STEP = .119


def stride(z):
    return STEP * np.clip((.926-z)/.81, 0., 1.)


def leg_bones(sign):
    side = 'L' if sign > 0 else 'R'
    hip = (sign*.096, .02, .926)
    knee = (sign*.092, -.025-sign*stride(.582), .582)
    ankle = (sign*.071, .022-sign*stride(.116), .116)
    toe = (sign*.076, -.161-sign*stride(.116), .037)
    return {'thigh'+side: ('hips', hip, knee),
            'shin'+side: ('thigh'+side, knee, ankle),
            'foot'+side: ('shin'+side, ankle, toe)}


BONES = {
    **BASE,
    'hips': (None, (0, .02, .933), (0, .02, 1.04)),
    'spine': ('hips', (0, .02, 1.04), (0, .02, 1.16)),
    'chest': ('spine', (0, .02, 1.16), (0, .015, 1.475)),
    'neck': ('chest', (0, .015, 1.475), (0, -.016, 1.55)),
    'head': ('neck', (0, -.016, 1.55), (0, -.044, 1.846)),
    **leg_bones(1), **leg_bones(-1),
    'clavL': ('chest', (.10, .015, 1.425), LS),
    'armL': ('clavL', LS, LE), 'foreL': ('armL', LE, LW),
    'handL': ('foreL', LW, LW + TURN @ [0, 0, -.112]),
    'toolL': ('handL', LW + TURN @ [0, 0, -.088], LW + TURN @ [0, 0, -.448]),
    'armR': ('clavR', SH*REV, EL*REV), 'foreR': ('armR', EL*REV, WR*REV),
    'handR': ('foreR', WR*REV, PALM*REV),
    'toolR': ('handR', PALM*REV, (PALM + AX*1.4)*REV),
    'cape1': ('chest', (0, .18, 1.46), (0, .343, .98)),
    'cape2': ('cape1', (0, .343, .98), (.055, .56, .355)),
}


class Plates(Armour):
    """板金の断面。細分した表面から画素単位で材質を拾う。"""
    def mesh(self, half=False):
        v, t = super().mesh(half)
        self.index = cKDTree(v) if len(self.pieces) > 1 else None
        return v, t

    def material_weights(self, P, names):
        if self.index is None:
            return np.broadcast_to(np.eye(len(names))[names.index(self.pieces[0][2])],
                                   (len(P), len(names)))
        ids = np.repeat([names.index(m) for m, n in self.materials], [n for m, n in self.materials])
        if self.index.data is not P:
            ids = ids[self.index.query(P)[1]]
        return np.eye(len(names))[ids]

    def tube(self, a, b, sizes, mat='steel', n=18, normal=(0, -1, 0)):
        axis = unit(b-a)
        side = unit(np.cross(axis, normal))
        top = np.cross(side, axis)
        v = np.arange(n)[:, None] * (2*np.pi/n)
        self.loft([a+(b-a)*t + np.sin(v)*side*w + np.cos(v)*top*d
                   for t, w, d in sizes], mat)


def body():
    # 差し込みを深くした黒い下地。関節を曲げた時に肌が見えない。
    p = Part('padding', voxel=.011, tris=112)
    p.bones = ['hips', 'spine', 'chest']
    p.chain([(0, .02, .891, .14), (0, .02, 1.02, .135), (0, .02, 1.19, .125),
             (0, .02, 1.35, .147), (0, .012, 1.48, .096)], mat='lining')
    p.ball((.085,.014,.918), (.095,.091,.104), mirror=True, mat='lining', k=.024)
    b = Plates('breast', None, 476, only=True, step=.0048)
    b.bones = ['chest', 'spine']
    # 胸の下縁から腹に重なる山形の板。
    def shape(r, a, i):
        f = np.maximum(np.cos(a), 0)
        r[:, 2] += f**2 * (1-abs(np.sin(a))*1.8) * [0, .038, .04, .04, .045, .047, .046, 0, 0, 0][i]
        r[:, 1] -= f**7 * [.022, .024, .025, .021, .014, .016, .018, .002, .001, 0][i]
        if i == 0:
            r[:, 2] -= .044*f**10
        return r
    b.oval([(1.117, .167, .136, 0, .014), (1.152, .157, .129, 0, .011),
            (1.181, .165, .137, 0, .008), (1.191, .16, .128, 0, .008),
            (1.22, .17, .137, 0, .01), (1.23, .19, .148, 0, .01),
            (1.249, .191, .146, 0, .01), (1.326, .219, .171, 0, .005),
            (1.413, .222, .147, 0, .008), (1.475, .158, .11, 0, .015)],
           'steel', n=36, power=.88, shape=shape)
    b.ridge([(1.277, 0, -.164, .008, .009), (1.32, 0, -.175, .016, .018),
             (1.358, 0, -.17, .008, .01)], 'gold')
    b.ridge([(1.298, 0, -.17, .008, .008), (1.316, 0, -.173, .041, .019),
             (1.325, 0, -.17, .015, .013)], 'gold')
    w = Plates('belt', 'hips', 380, step=.006)
    w.oval([(.809, .078, .094, 0, .014), (.93, .197, .147, 0, .016),
            (1.015, .185, .136, 0, .017), (1.043, .184, .147, 0, .012),
            (1.101, .172, .145, 0, .012), (1.122, .163, .133, 0, .016)],
           'hide', half=True, power=.84)
    w.ridge([(.841, 0, -.119, .025, .017), (.94, 0, -.14, .068, .023),
             (1.042, 0, -.148, .092, .024), (1.061, 0, -.13, .094, .022)],
            'hide', half=True)
    w.oval([(.897, .031, .054, .223, -.004), (.915, .048, .065, .224, 0),
            (1.032, .048, .071, .204, 0), (1.053, .039, .063, .203, .005)],
           'hide', power=.46, n=16)
    w.oval([(1.034, .039, .012, 0, -.145), (1.041, .048, .017, 0, -.153),
            (1.079, .048, .017, 0, -.151), (1.087, .036, .011, 0, -.145)],
           'dark', half=True, power=.4)
    # 右腰の短い柄と鞘、左腰から下がる二本の革紐。
    knife = Plates('knife', 'hips', 92, only='R', step=.006)
    knife.tube(np.array([.128,-.13,.898]), np.array([.19,-.124,1.172]),
               [(0,.009,.009),(.45,.025,.022),(.54,.024,.02),(.55,.041,.032),
                (.59,.04,.029),(.64,.015,.014),(.93,.014,.014),(1,.008,.007)],'hide',n=10)
    straps = Part('straps', voxel=.004, tris=88, bone='hips', only=True)
    for z in (.913, .949):
        straps.chain([(.13,-.115,1.039,.009), (.175,-.115,z+.026,.007),
                      (.238,-.07,z,.007),(.249,.002,z+.021,.007)],n=3,mat='hide',k=.001)
    return [p, b, w, knife, straps]


def legs(sign):
    t = Plates('legs', 'thigh', 324)
    def thigh(r, a, i):
        front = np.maximum(np.cos(a), 0)
        r[:, 1] -= .012*front**12
        if i < 2:
            r[:, 2] += .052*front**5
        if i >= 4:
            r[:, 2] += .052*np.sin(a) - .032*(1-front)
        return r
    t.oval([(.575, .075, .079, .099, -.024), (.592, .078, .084, .099, -.022),
            (.713, .094, .104, .102, -.012), (.812, .104, .117, .103, .001),
            (.89, .103, .112, .108, .012), (.941, .092, .10, .104, .013)],
           'steel', n=24, power=.92, shape=thigh)
    s = Plates('shin', 'shin', 504)
    def greave(r, a, i):
        front = np.maximum(0, np.cos(a))
        r[:, 1] -= (.016 if i < 5 else .022)*front**8
        if i >= 5:
            r[:, 2] += [.0, -.012, .045][i-5]*front**4
        r[:, 0] -= .01*ss(.53,.21,r[:,2])
        r[:, 0] += .007*ss(.042,.002,r[:,0])
        return r
    s.oval([(.198, .055, .065, .085, .02), (.281, .067, .076, .087, .022),
            (.374, .081, .094, .092, .021), (.464, .078, .091, .096, .0),
            (.511, .066, .073, .096, -.012), (.521, .076, .084, .098, -.02),
            (.566, .08, .089, .098, -.02), (.589, .066, .081, .098, -.02)],
           'steel', n=24, shape=greave)
    for wing in (-1, 1):
        s.ridge([(.512, .098, -.119, .009, .008), (.546, .098+.026*wing, -.122, .022, .022),
                 (.584, .098+.064*wing, -.105, .002, .01)])
    s.ridge([(.503, .098, -.124, .005, .01), (.546, .098, -.131, .037, .028),
             (.567, .098, -.129, .032, .03), (.622, .098, -.118, .002, .006)])
    c = Plates('cuff', 'shin', 212)
    def hem(r, a, i):
        r[:,0] -= .008
        if i <= 1:
            r[:, 2] += .012*np.sin(7*a+1) + .006*np.sin(a*11)
        else:
            r[:, 2] += .014*np.cos(2*a)
        return r
    c.oval([(.152, .069, .077, .085, .022), (.182, .064, .074, .085, .021),
            (.242, .066, .081, .086, .02), (.28, .077, .091, .087, .022),
            (.292, .071, .081, .087, .02)], 'suede', n=32, shape=hem)
    f = Plates('boot', 'foot', 292)
    f.oval([(.001, .063, .132, .086, -.052), (.022, .065, .144, .086, -.055),
            (.053, .064, .14, .086, -.054), (.072, .065, .118, .085, -.038),
            (.096, .061, .086, .085, -.007), (.149, .056, .064, .085, .02),
            (.205, .051, .059, .085, .019)], 'steel', power=.74, n=24, shape=lambda r,a,i: r-[.007,0,0])
    # 膝裏をふさぐ布は太ももから独立させ、動く膝の中心に合わせる。
    # 板金は片脚ずつ独立して動かす。歩幅を広げても反対の靴に引っ張られない。
    only = True if sign > 0 else 'R'
    for p in (t,s,c,f):
        p.tris //= 2
        p.only = only
        p.name += 'L' if sign>0 else 'R'
        for pts, _, _ in p.pieces:
            pts[:, 0] -= .006
            pts[:, 1] -= sign*(STEP if p is f else stride(pts[:,2]))
    joint = Part('knees', voxel=.008, tris=48, bone='thigh', only=only)
    joint.ball((.092,-.019-sign*stride(.58),.58), (.069,.072,.078), mat='lining')
    return [t, s, c, f, joint]


def arms():
    pads = Plates('spikes', 'clav', 252, only=True, step=.004)
    def rim(r, a, i):
        r[:, 2] += (1-i/6)*(.035*np.abs(np.sin(a)) - .004*np.cos(a))
        return r
    pads.oval([(1.339, .102, .128, .252, .006), (1.352, .119, .145, .257, .006),
               (1.378, .116, .141, .259, .007), (1.432, .104, .123, .258, .009),
               (1.476, .084, .099, .252, .009), (1.501, .055, .069, .248, .008),
               (1.51, .018, .032, .243, .008)], 'steel', shape=rim)
    for y, x, z in ((-.075, .418, 1.431), (-.006, .425, 1.508), (.075, .416, 1.446)):
        pads.tube(np.array([.322, y, 1.392]), np.array([x, y*1.34, z]),
                  [(0, .028, .027), (.36, .026, .024), (1, .001, .001)], 'gold', n=10)
    small = Plates('pad', 'clav', 104, only='R')
    small.oval([(1.34, .100, .112, .251, .002), (1.365, .108, .128, .253, 0),
                (1.424, .095, .113, .235, .005), (1.475, .048, .076, .221, .006)],
               'steel', shape=lambda r, a, i: r-np.c_[0*a, 0*a, .048*np.sin(a)])
    arms = []
    for m, a, b, c in [(True, LS, LE, LW), ('R', SH, EL, WR)]:
        up = Plates('sleeve' if m is True else 'swordarm', 'arm', 214, only=m)
        up.tube(a, b, [(-.1, .057, .061), (.25, .087, .089), (.57, .076, .081),
                       (.82, .061, .068), (.98, .069, .07), (1.12, .047, .049)], 'hide')
        for j in range(3 if m is True else 2):
            t = .26+j*.154
            w = .095-.006*j
            up.tube(a, b, [(t, w-.013, w-.008), (t+.18, w+.003, w+.007),
                           (t+.21, w, w)], 'dark')
        low = Plates('brace' if m is True else 'swordbrace', 'fore', 171, only=m)
        low.tube(b, c, [(-.145, .047, .047), (-.044, .07, .068), (.092, .075, .072),
                        (.174, .069, .068), (.25, .073, .074), (.67, .063, .061),
                        (.88, .051, .052), (.91, .058, .058), (1.03, .056, .054),
                        (1.064, .045, .047)], 'steel')
        arms.extend([up, low])
    h = Part('hand', voxel=.004, tris=196, bone='hand', only=True, soft=.002)
    hand = lambda x, y, z: LW + TURN @ [x, y, z]
    h.ball(hand(0, 0, -.04), (.044, .052, .071), TURN, mat='dark')
    for j in range(4):
        y = -.039+j*.024
        h.chain([(*hand(.019, y, -.065), .017), (*hand(.011, y, -.11+.006*j), .014),
                 (*hand(-.024, y, -.13+.006*j), .011)], n=3, mat='dark', k=.004)
    h.cone(hand(0, -.025, -.023), hand(-.044, -.059, -.093), .024, .014, k=.009, mat='dark')
    # 担いだ柄に巻き付けた革手袋。指は柄と一緒に動かす。
    fist = Part('fist', voxel=.0035, tris=206, bone='tool', only='R', soft=.002)
    fist.ball(at(0, -.017, -.018), (.054, .044, .057), mat='hide')
    for i in range(4):
        t = (i-1.5)*.026
        fist.chain([(*at(t, -.01, -.025), .018), (*at(t, .032, -.016), .016),
                    (*at(t, .033, .02), .016), (*at(t-.006, .006, .036), .013)],
                   k=.003, n=2, mat='hide')
    fist.cone(at(.038, -.04, .012), at(.055, .014, .034), .021, .015, k=.008, mat='hide')
    return [pads, small, *arms, h, fist]


def chain():
    p = Plates('chain', 'hand', 378, only=True, step=.0022)
    # 細い輪を軽量化でつぶさないよう、六角の輪と三角断面から直接作る。
    def at_link(v):
        return LW + np.asarray(v) @ TURN.T
    for j in range(10):
        x = unit([.97, .23, 0]) if j % 2 == 0 else unit([-.37, .93, 0])
        y = np.array([-x[1], x[0], 0])
        c = np.array([-.012, -.004, -.127-.032*j])
        a, b = np.meshgrid(np.arange(6)*np.pi/3+np.pi/2, np.arange(3)*2*np.pi/3, indexing='ij')
        radial = np.cos(a)[..., None]*x + np.sin(a)[..., None]*[0,0,1]
        v = c + .0105*np.cos(a)[...,None]*x + .020*np.sin(a)[...,None]*[0,0,1]
        v += .0052*(np.cos(b)[..., None]*radial + np.sin(b)[..., None]*y)
        i = np.arange(a.size).reshape(a.shape)
        k, l, m = np.roll(i, -1, 0), np.roll(i, -1, 1), np.roll(i, (-1,-1), (0,1))
        t = np.vstack([np.stack([i,m,k], -1).reshape(-1,3), np.stack([m,i,l], -1).reshape(-1,3)])
        p.pieces.append((at_link(v.reshape(-1, 3)), t, 'gold'))
    v = at_link([(-.012,0,-.424), (-.012,0,-.507),
                 (-.012,-.017,-.448), (.023,0,-.444), (-.012,.017,-.448), (-.047,0,-.444)])
    i = np.arange(2,6)
    k = np.roll(i,-1)
    p.pieces.append((v, np.vstack((np.c_[i,k,i*0],np.c_[k,i,i*0+1])), 'dark'))
    return p


def at(t, v=0, f=0):
    """柄を原点として長手、刃幅、厚みを指定。"""
    return PALM + np.asarray(t)[..., None]*AX + np.asarray(v)[..., None]*UP + np.asarray(f)[..., None]*FLAT


def sword():
    b = Plates('blade', 'tool', 134, only='R', step=.0087)
    section = [(-.119,-.003), (-.078,-.030), (.072,-.030), (.112,-.011),
               (.112,.011), (.072,.030), (-.078,.030), (-.119,.003)]
    # 下刃の先を斜めに落とし、鎬の両面に幅の違う刃を付ける。
    rings = [[at(t, w*v, f) for v, f in section]
             for t,w in [(.137, .94), (.157, 1), (1.225, .89)]]
    rings.append([at(1.335+.35*v, .86*v, f*.82) for v,f in section])
    rings.append([at(1.466+.11*v, .036+.028*v, f*.08) for v,f in section])
    b.loft(rings, 'steel')
    g = Plates('grip', 'tool', 226, only='R', step=.005)
    a = np.arange(16)*np.pi/8
    g.loft([at(t, np.sin(a)*r, np.cos(a)*r) for t, r in
            [(-.309,.029), (-.299,.04), (-.242,.037), (-.222,.022), (.102,.021),
             (.114,.033), (.142,.039)]], 'hide')
    a = np.linspace(-np.pi/2, np.pi/2, 20)
    g.loft([at(.13+r*np.cos(a), r*np.sin(a), f) for f,r in
            [(-.047,.066),(-.042,.078),(.042,.078),(.047,.066)]], 'steel')
    g.tube(at(.161, 0, -.056), at(.161, 0, .056),
           [(0,.015,.015),(.19,.023,.023),(.81,.023,.023),(1,.015,.015)], 'gold', normal=UP)
    # 柄尻の細い革ひもは、平らな刃とは別に軽量化して形を残す。
    ties = Part('ties', voxel=.003, tris=76, only='R', bone='tool')
    a = at(-.248, -.022)
    for j, drift in enumerate([(-.027,.021,-.126),(.012,.038,-.114),(.047,.012,-.09)]):
        tip = a+drift
        ties.chain([(*a,.009), (*((a+tip)*.5+[.009,0,0]),.007), (*tip,.003)],
                   n=3, k=.001, mat='hide')
    return [b, g, ties]


def collar():
    # 高い襟から胸へ布を三重にたるませる。後ろは外套にかぶせる。
    p = Plates('collar', 'chest', 390, only=True, step=.006)
    a = np.arange(72)*np.pi/36
    def ring(w, d, h, sag, tilt, skew):
        ripple = .008*np.sin(a*5+h*8) + .004*np.sin(a*9+skew)
        drape = ss(.15,.94,-np.sin(a)) * ss(-.43,.40,np.cos(a)) * ss(1.54,1.45,h)
        return np.c_[(w+ripple)*np.sin(a)-.049*drape, .008-(d+ripple)*np.cos(a)-.042*drape,
                     h-sag*np.maximum(np.cos(a+skew), 0)**2-.043*np.maximum(-np.cos(a),0)**2
                     + tilt*np.sin(a) + .007*np.sin(a*3+h*28)-.018*drape]
    p.loft([ring(*r) for r in [
        (.187,.169,1.443,.085,.03,.17), (.213,.196,1.465,.10,.035,.17),
        (.225,.202,1.486,.10,.031,.17), (.207,.179,1.49,.094,.026,.11),
        (.204,.186,1.51,.089,.017,-.08), (.191,.183,1.524,.082,.017,-.08),
        (.177,.165,1.535,.08,.016,-.08), (.169,.166,1.556,.067,-.006,.09),
        (.147,.149,1.574,.055,-.008,.09), (.109,.123,1.577,.053,-.01,.09),
        (.081,.089,1.551,.049,-.01,.09), (.083,.087,1.438,.08,-.01,.09)]], 'cloth')
    return p


# 外套は肩から風下へ斜めに流す。単一の曲面の表・裏・裂けた縁をつなぐ。
def width(z):
    return .206 + .351*(1.474-z) + .096*(1.474-z)**2


def cloth_coords(x, z):
    t = 1.474-z
    u = (x-.036*t**2)/width(z)
    return t, u


def folds(x, z):
    t, u = cloth_coords(x, z)
    # 肩甲骨の下で向きが変わる斜めの谷と、首から落ちる弧状の小じわ
    a = x + .19 - t*(.15+.506*t)
    d = a/(.071+.114*t)
    sweep = (.59*np.sin(d*3.45-.6) - 1.24*np.exp(-d*d*4.8)
             + .185*np.sin(6.4*d+.82*t) + .09*np.cos(8.3*d+1.2))
    arc = t - .172 + .19*u*u + .029*np.sin(4*x)
    fall = np.sin(67*arc + 2.5*np.sin(arc*13)) * ss(.43, .04, t)
    waves = (np.sin(u*15+1.5*t) + .42*np.cos(26*u-2*t))*.52
    return (.49*waves + sweep)*ss(.005, .39, t), fall


def hem_height(u):
    return np.interp(u, [-1,-.91,-.82,-.71,-.59,-.49,-.39,-.35,-.29,-.21,-.12,
                         .03,.16,.32,.45,.58,.71,.79,.86,.94,1],
                     [.400,.363,.301,.347,.253,.332,.426,.623,.902,.668,.523,
                      .456,.398,.331,.302,.288,.312,.426,.50,.466,.433])


def cape():
    p = Plates('cape', None, 1510, only=True)
    p.bones = ['chest', 'cape1', 'cape2']
    rng = np.random.default_rng(47)
    n, m = 201, 181
    a = np.linspace(-1, 1, n)
    edge = hem_height(a)
    # 不規則な大小の切れ目。先端は風に沿って少し外を向く。
    teeth = np.zeros(n)
    for count in (33, 59, 101):
        k = np.linspace(-1,1,count)
        teeth += np.interp(a, k, rng.uniform(-1, 1, count)) * (.055 if count < 40 else .033)
    edge += teeth + rng.uniform(-.017, .017, n)
    for j in range(3,n-3,6):
        edge[j] += rng.uniform(.046,.126)
        edge[j+1] -= rng.uniform(.02,.055)
    u, v = np.meshgrid(a, np.linspace(0, 1, m))
    # 切れ目を格子の最後の行だけで作ると縦長の面になる。等間隔で布を張ってから裁つ。
    z = 1.488 - .042*u*u*(1-v) - 1.34*v
    t = 1.474-z
    x = u*width(z) + .041*t*t + .016*np.sin(6*t)*u
    x -= .036*ss(.65,.89,u)*ss(.04,.25,t)*ss(.91,.63,t)
    # 左肩からひじにかかる端は少し開き、風に遊ぶ細かいほつれを残す。
    fly = ss(.93,1,abs(u)) * ss(.13,.38,t) * ss(.98,.66,t)
    x += fly * u * (.006*np.sin(83*z+u*12) + .008*np.cos(51*z) + .006)
    sweep, fall = folds(x,z)
    y = (.177 + .367*t + .023*np.sin(4*t) - (.066+.135*t)*u**2
         + .053*sweep + .017*fall + .019*np.sin(11*u + t*1.7)*t)
    # 擦り切れた縁が波打ちながら裏側にめくれる。
    roll = ss(.127,.006,z-hem_height(u))
    y -= roll*(.023+.014*np.cos(u*47))
    outer = np.stack([x, y, z], -1).reshape(-1, 3)

    ids = np.arange(n*m).reshape(m, n)
    i = ids[:-1,:-1][z[:-1,:-1] >= edge[:-1]]
    front = np.vstack([np.c_[i,i+1,i+n], np.c_[i+n,i+1,i+n+1]])
    used, mapping = np.unique(front, return_inverse=True)
    outer = outer[used]
    inner = outer - [0, .024, 0]
    front = mapping.reshape(-1,3)
    border = np.vstack([front[:,[j,(j+1)%3]] for j in range(3)])
    _, i, cnt = np.unique(np.sort(border,axis=1),axis=0,return_index=True,return_counts=True)
    rim, k = border[i[cnt==1]].T
    size = len(outer)
    t = np.vstack((front,front[:,::-1]+size,np.c_[k,rim,rim+size],np.c_[rim+size,k+size,k]))
    p.pieces.append((np.vstack([outer,inner]), t, 'cloth'))
    return p


def head():
    # 顔の土台は従来の頭。左右のまぶた・傷を描き分けるため全周を展開する。
    cached = []
    base_face(cached)
    h = cached[0]
    h.only, h.tris, h.voxel = True, 850, .0029
    h.ball((.045, -.038, 1.633), (.018, .029, .033), k=.018, mat='skin', mirror=True)
    h.cone((0,.014,1.48), (0,.011,1.625), .076, .056, mat='skin', k=.02)
    h.xf = ((0, .27, 1.49), np.array([1.016, 1.16, .864]))
    r = Part('hair', voxel=.0035, tris=796, bone='head', soft=.003)
    r.xf = h.xf
    r.ball((0,.027,1.761), (.088,.106,.092), mat='hair', k=.012)
    r.ball((0,.059,1.694), (.074,.069,.062), mat='hair', k=.013)
    r.ball((0,-.119,1.707), (.082,.112,.082), cut=True, mat='hair', k=.005)
    r.box((0, 0, 1.485), (1,1,.178), rot(-17), cut=True, mat='hair', k=.002)
    r.chain([(.076,-.021,1.756,.014),(.078,-.019,1.712,.01),(.075,-.021,1.67,.003)],
            k=.004, mat='hair', mirror=True)
    rng = np.random.default_rng(22)
    for j in range(75):
        z = 1-(j+.5)/75*1.32
        a = j*2.39996
        n = np.array([abs(np.sin(a))*np.sqrt(1-z*z), np.cos(a)*np.sqrt(1-z*z), z])
        if n[1] < -.45 and z < .51:
            continue
        root = n*[.083,.098,.085] + [0,.027,1.76]
        d = n*[.62,.62,.62]+[.026,.33,.65]+rng.uniform(-.16,.16,3)
        tuft(r, root, d, rng.uniform(.027,.049)+.008*z, rng.uniform(.011,.017),
             bend=(0,.28,.04), k=.005, mat='hair', mirror=root[0]<.02)
    for x,z in [(.004,1.718),(.022,1.726),(.038,1.716),(.054,1.732)]:
        r.chain([(x*.78,-.054+5*x*x,1.817,.013), (x,-.092+6*x*x,1.769,.0085),
                 (x+.003,-.113+7*x*x,z,.0017)], n=4, k=.002, mat='hair', mirror=True)
    for x in (.014,.031,.047):
        r.cone((x+.004,-.099+7*x*x,1.704),(x,-.092+6*x*x,1.759),
               .007,.001,cut=True,k=.001,mat='hair',mirror=True)
    return [h, r]


def companion():
    # 肩の青い灯の位置に座る小さな仲間。首元から靴まで不透明な衣装にする。
    p = Part('sprites', voxel=.002, tris=318, bone='clav', only=True, soft=.0009)
    p.ball((.151,-.042,1.604), (.018,.019,.021), mat='silk', k=.003)
    p.ball((.152,-.038,1.619), (.022,.021,.015), mat='blue', k=.002)
    p.cone((.155,-.038,1.623), (.152,-.028,1.647), .014,.001, mat='blue', k=.002)
    p.chain([(.173,-.047,1.516,.019), (.162,-.047,1.557,.015), (.153,-.042,1.583,.012)],
            mat='hide', k=.004)
    for d in (-1,1):
        p.chain([(.153+d*.011,-.043,1.575,.008), (.163+.029*d,-.071,1.555,.006),
                 (.167+.043*d,-.073,1.526,.005)], mat='silk', k=.003, n=2)
        p.chain([(.173+.011*d,-.048,1.523,.013), (.168+.015*d,-.109,1.499,.011),
                 (.158+.021*d,-.128,1.444,.005), (.152+.021*d,-.14,1.44,.004)],
                mat='silk', k=.003, n=3)
        for dz in (-.025,.055):
            p.add(Blade((.17,-.028,1.576), (.17+.099*d,.021,1.578+dz),
                        .014,.001,.006,.001,(0,-1,.2)), mat='wing', k=.002)
    return p


def parts():
    return [*body(), *legs(1), *legs(-1), *arms(), chain(), *sword(), collar(), cape(), *head(), companion()]


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def tone(rgb):
    return np.array(rgb)/255


def facepaint(P, N, noise):
    X, y, z = P.T
    x = abs(X)
    f = ss(-.023, -.071, y)
    def stroke(d, w, fade=.001):
        return ss(w+fade, w-fade, abs(d))
    def spot(xc, zc, w, h):
        return ss(1, .04, np.hypot((x-xc)/w, (z-zc)/h))
    def layer(c, color, m):
        return mix(c, tone(color), m*f)
    c = np.tile(tone((193,136,101)),(len(P),1))
    c *= (1 + .14*N[:,2] + .065*noise(P*86))[:,None]
    c = mix(c, tone((92,53,39)), .51*ss(1.663,1.577,z)*ss(-.09,.0,y))
    neck = ss(1.621,1.577,z)*ss(-.085,-.048,y)
    c = mix(c,tone((87,48,32)),neck*(.52+.33*ss(.045,.011,x)))
    c = mix(c, tone((97,53,37)), .83*spot(.083,1.691,.014,.023))
    c = layer(c,(101,67,51), .46*ss(1.661,1.603,z))
    c = layer(c,(237,187,141), .79*spot(.036,1.681,.031,.019)+.6*spot(.007,1.596,.031,.014))
    hollow = stroke(x-.046-.57*(z-1.664), .009,.01)*ss(1.679,1.66,z)*ss(1.616,1.65,z)
    c = layer(c,(87,49,30),.51*hollow+.45*spot(.064,1.635,.021,.048))
    c = layer(c,(75,39,26),.5*stroke(x-.018+.55*(z-1.661),.0013,.004)
              *ss(1.668,1.655,z)*ss(1.625,1.64,z))
    # 眉間から鼻筋、鼻翼、引き結んだ口
    c = layer(c,(86,45,26),.53*spot(.013,1.68,.009,.036))
    c = layer(c,(252,206,161),.88*spot(0,1.675,.011,.034))
    c = layer(c,(58,31,21),.89*spot(.011,1.656,.008,.004)+.76*spot(0,1.653,.006,.005))
    c = layer(c,(98,55,38),.5*spot(0,1.641,.005,.012))
    lip = z-(1.631 - .01*(x/.029)**2 - .001*np.cos(x*238))
    c = layer(c,(120,63,43),.88*spot(.004,1.631,.033,.012))
    c = layer(c,(245,166,123),.68*spot(.002,1.625,.023,.0047))
    c = layer(c,(49,26,20),stroke(lip,.0018)*ss(.033,.025,x)+.8*spot(.027,1.624,.006,.005))
    c = layer(c,(56,31,22),.86*spot(.003,1.615,.023,.007))
    # 右は閉じたまぶた、左は目尻の上がった鋭い目。
    c = layer(c,(48,24,17),.9*spot(.032,1.71,.038,.025))
    c = layer(c,(86,43,29),.64*spot(.036,1.698,.034,.018))
    c = layer(c,(67,36,22),.66*stroke(x-.005-.21*(z-1.72),.001,.0017)
              *ss(1.746,1.722,z)*ss(1.709,1.718,z))
    u = (x-.034)/.02
    t = ((x-.009)/.051).clip(0,1)
    brow = 1.710+.018*t-.009*ss(.68,1,t)
    c = layer(c,(16,11,10),stroke(z-brow, .0057*(1-.45*t*t),.0013)*ss(.005,.011,x)*ss(.062,.052,x))
    v = z - (1.702+.0039*u)
    in_eye = ss(1.07,.87,abs(u))
    open_eye = (X>0)*in_eye
    lid = .0056*(1-u**4).clip(0) + .0009*u
    lower = -.0057*(1-u**2).clip(0)
    eye = ss(-.0008,.0008,lid-v)*ss(-.0008,.0008,v-lower)*open_eye
    c = layer(c,(218,220,214),eye)
    r = np.hypot(x-.031,v-.0016)
    c = layer(c,(40,27,18),ss(.0079,.0062,r)*eye)
    c = layer(c,(7,5,5),ss(.0046,.0036,r)*eye)
    c = layer(c,(255,253,238),ss(.0018,.0006,np.hypot(x-.028,v-.0031))*eye)
    c = layer(c,(12,9,8),stroke(v-lid-.0007,.0022)*open_eye)
    c = layer(c,(46,26,22),.95*stroke(v-lower+.001,.0015)*open_eye)
    c = layer(c,(91,50,36),.65*stroke(v-lower+.005,.0014)*open_eye)
    shut = (X<0)*in_eye
    c = layer(c,(222,159,118),spot(.034,1.705,.018,.007)*shut)
    c = layer(c,(38,20,13),stroke(v+.0027-.004*u*u,.0024)*shut)
    scar = X+.038+.19*(z-1.69)
    mark = ss(1.653,1.665,z)*ss(1.739,1.723,z)*(1-.75*shut)
    c = layer(c,(105,50,36),stroke(scar,.00145)*mark)
    return layer(c,(246,174,133),.62*stroke(scar-.0021,.001)*mark)


def clothpaint(part, P, N, noise):
    x, y, z = P.T
    t, u = cloth_coords(x, z)
    broad, drop = folds(x, z)
    fleck = noise(88*P + 3)
    mottled = noise(24*P)
    thread = noise(P*[158,139,190])
    if part == 'cape':
        front = ss(.26,-.26,N[:,1])
        ridge = 1.14*broad + .81*drop
        weather = ss(.91,.31,z) + .47*ss(.77,1,abs(u))
        c = np.tile(tone((66,65,65)), (len(P),1))
        c = mix(c,tone((130,123,116)),.405*weather*(.47+.7*fleck))
        c *= (1.01 + .362*ridge + .22*(mottled-.5) + .55*(fleck-.5)
              + .79*(thread-.5))[:,None].clip(.25,1.94)
        fray = z-hem_height(u) + .10*(fleck-.5) + .11*(thread-.5)
        # ほつれた先の裏に落ちる影。折り返しの稜に細い繊維の明るさを残す。
        c *= (1+.34*ss(.175,.088,fray))[:,None]
        c = mix(c,tone((19,17,17)),.88*ss(.086,.008,fray))
        fibers = ss(.56,.78,noise(P*[181,94,62]))*ss(.17,.055,fray)
        c = mix(c,tone((166,143,123)),.52*fibers)
        c = mix(c, tone((11,11,12)), front*(.80-.145*ss(.68,.26,z)))
        c *= (1-.23*ss(.72,.97,abs(u))*(1-front)*ss(.60,.93,z))[:,None]
    else:
        angle = np.arctan2(x, .01-y)
        crease = z+.096*np.maximum(np.cos(angle+.10),0)**2-.033*np.sin(angle)
        shade = .31*np.sin(crease*152)+.14*np.cos(crease*345+1.3*np.cos(3*angle))
        c = np.tile(tone((39,38,38)),(len(P),1))
        c *= (1+shade+.33*N[:,2]+.62*(mottled-.5)+.87*(thread-.5))[:,None]
    stains = ss(.61,.71,noise(P*12+3))*ss(.64,.73,fleck)
    return mix(c, tone((58,15,7)), stains*.52)


def swordpaint(part, P, N, noise):
    d = P - PALM
    t, v, f = d@AX, d@UP, d@FLAT
    n = noise(P*40)
    fleck = noise(P*140)
    if part == 'blade':
        off = (v/(1-.11*(t-.153)) + .004*(n-.5))
        shine = ss(.063,.069,off) + ss(-.062,-.068,off)
        tip = ss(1.31,1.335,t-.35*v)
        rear = ss(.025,-.02,f)
        c = np.tile(tone((55,53,52)),(len(P),1))
        c = mix(c,tone((29,27,26)),ss(.01,.075,v))
        c += rear[:,None]*tone((24,27,29))
        bevel = mix(np.tile(tone((136,128,123)), (len(P),1)),tone((211,203,197)),ss(-.08,.07,v))
        bevel = mix(bevel,tone((187,178,163)), tip)
        c = mix(c,bevel, shine+tip)
        c *= (.98 + .35*(n-.5)+.64*(fleck-.5)+.16*(noise(P*[17,20,136])-.5))[:,None]
        # 刃元の薄い飛沫と、切っ先ほど濃く垂れる暗赤色
        drips = noise(np.c_[t*69-v*16+.32*(n-.5), f*7, v*5.7]+5)
        blood = ss(.48,.72, drips + .14*(fleck-.5))*ss(.59,1.31,t)
        blood += .55*ss(.62,.75,fleck)*ss(.45,.62,n)
        blood *= (1-.56*rear)*(.85+.4*fleck)
        return mix(c,tone((59,9,6)),blood)
    ring = np.hypot(v,t-.13)
    grip = mix(np.tile(tone((78,62,50)), (len(P),1)),tone((183,169,143)),.42*n+.26*N[:,2])
    grip = mix(grip,tone((32,24,22)),ss(.4,.49,abs(((t*38+v*10) % 1)-.5)))
    med = mix(np.tile(tone((121,111,101)), (len(P),1)),tone((56,48,41)),
              ss(.008,.002,abs(ring-.059))+.58*ss(.021,.013,abs(ring-.019)))
    return mix(grip,med,((t>.11)|(t<-.227))*(v>-.047)+((t>.11)&(v<=-.047)))


def platepaint(part, P, N, C, noise):
    x,y,z = P.T
    side = 0
    if part.endswith(('L','R')):
        side = 1 if part.endswith('L') else -1
        part = part[:-1]
        x = x+.006
        y = y + side*(STEP if part == 'boot' else stride(z))
    nx,ny,nz = N.T
    base = lambda label: np.linalg.norm(C-tone(PALETTE[label]),axis=1)<.025
    steel, gold, hide = [base(k) for k in ('steel','gold','hide')]
    grain, pit = noise(P*98), noise(P*[36,39,21])
    n = noise(P*12)
    # 板金に映る暗い地面と空、小さい面取りの反射。
    light = np.clip(.26 + .59*nz + .13*nx + .1*abs(ny),0,1)
    gleam = np.exp(-((nx-.24)/.34)**2)*ss(.23,.9,abs(ny))
    val = (.30 + .87*light + .46*gleam + .18*(pit-.5) + .18*(grain-.5) + .14*(n-.5))
    c = C*val[:,None]
    if side:
        c *= (1+.085*side*ss(.02,-.095,y))[:,None]
    if part in ('breast','legs','shin','brace','swordbrace','spikes','pad','boot'):
        # 磨いた面に長くのびる映り込みと細い光の筋
        bands = .39*np.exp(-((nx-.37)/.155)**2) + .23*np.exp(-((nx+.57)/.095)**2)
        c += (bands*steel)[:,None]*tone((150,144,135))
    edge = lambda d, w=.004: ss(w+.002,w-.001,abs(d))
    def trim(c, d, color=(181,143,81), w=.005):
        c = mix(c,tone((25,19,16)),edge(d,w+.005))
        return mix(c,tone(color)*val[:,None],edge(d,w))
    if part == 'breast':
        u = abs(x)
        c *= (1+.23*ss(1.248,1.339,z)*ss(-.02,-.126,y))[:,None]
        c = trim(c, z-1.116+.044*ss(.085,0,u),w=.004)
        c = trim(c, z-1.207+.68*u,w=.003)
        c = trim(c, z-1.27+.52*u,(133,118,96),w=.006)
        c = mix(c, tone((240,218,193)), .52*edge(x,.002)*ss(1.27,1.19,z))
        band = z-1.35+.95*x
        bandmask = ss(-.035,-.089,y)
        c = mix(c,tone((27,19,16)),edge(band,.035)*bandmask)
        c = mix(c,tone((77,49,35))*val[:,None],edge(band,.026)*bandmask)
        c = mix(c,tone((164,123,80)),edge(abs(band)-.021,.001)*bandmask)
        # 帯の鋲とバックル
        q = x-.081
        d = np.maximum(abs(band)-.034, abs(z-1.274-q)-.019)
        c = mix(c,tone((194,163,119))*val[:,None],edge(d,.004)*bandmask)
        dots = np.hypot(band*.65, (x+.009)%.046-.023)
        c = mix(c,tone((194,158,107)),ss(.006,.002,dots)*bandmask)
        c = mix(c,tone((185,142,72))*val[:,None],gold.astype(float))
    if part == 'belt':
        c = trim(c,z-1.044-.12*x,(93,66,47),w=.006)
        c = trim(c,z-1.093+.08*x,(122,94,61),w=.003)
        c = trim(c,z-1.016-.13*x,(42,28,20),w=.006)
        lace = ss(.069,.053,x)*ss(-.131,-.146,y)*ss(.886,.93,z)*ss(1.045,1.027,z)
        cord = np.minimum(abs((z+.51*x)%.044-.022),abs((z-.51*x)%.044-.022))
        c = mix(c,tone((147,104,67))*val[:,None],edge(cord,.0024)*lace)
        c = mix(c,tone((164,142,106)),edge(abs(x-.037)+abs(z-1.06),.01)*(y<-.138))
        # 革袋のかぶせと縫い代
        pouch = (x>.177)*(z<1.054)
        flap = z-.995-.41*abs(x-.208)
        c = mix(c,tone((21,15,12)),pouch*edge(flap,.008))
        c = mix(c,tone((139,96,59)),pouch*edge(flap-.006,.002))
        c = mix(c,tone((133,92,52)),pouch*edge(abs(y)-.057,.003))
        c = mix(c,tone((26,20,17)),.73*ss(.151,.168,x)*ss(-.042,-.093,y))
    if part == 'straps':
        c = mix(c,tone((154,137,121)),.7*ss(-.081,-.118,y))
    if part == 'ties':
        c *= .65
    if part == 'knife':
        c = mix(c,tone((31,23,20)),.72*edge((z+.5*x)%.018-.009,.002))
        c = trim(c,z-1.056,(154,119,77),w=.008)
        c = mix(c,tone((150,138,117)),ss(1.14,1.155,z))
    if part == 'spikes':
        c *= (1-.34*ss(1.441,1.38,z)*steel)[:,None]
        c = trim(c,z-1.36-.34*abs(x-.25),w=.015)
    if part == 'pad':
        c = trim(c,z-1.363+.44*(x-.25),w=.008)
        # 右肩の前側には外套の端がかかる。背側は銀の肩当てが見える。
        drape = ss(.024,-.028,y)*ss(1.332,1.386,z+.3*(x-.24))
        c = mix(c,tone((35,33,34))*val[:,None],drape)
    if part in ('sleeve','swordarm','brace','swordbrace'):
        a,b = {'sleeve':(LS,LE),'swordarm':(SH,EL),'brace':(LE,LW),'swordbrace':(EL,WR)}[part]
        q = (P-a)@unit(b-a)/np.linalg.norm(b-a)
        if 'brace' in part:
            for t in (.15,.915):
                c = trim(c,(q-t)*.30,(154,116,67),w=.006)
            across = x - (a[0]+q*(b[0]-a[0]))
            # 甲の中央に立つ細い稜と斜めの留め帯
            seam = abs(across-.006) - (.037-.016*q)
            c = mix(c,tone((31,28,26)),edge(seam,.003)*ss(.16,.24,q))
            c = mix(c,tone((238,226,198)),.63*edge(seam+.005,.0018))
            for t in (.32,.718):
                v = (q-t)*.30+.31*across
                c = trim(c,v,(66,44,32),w=.006)
                c = mix(c,tone((177,146,93)),ss(.007,.003,np.hypot(v,across-.013)))
            c = mix(c,tone((65,22,13)),ss(.81,.89,grain)*steel*.17)
        else:
            for t in (.43,.6,.76,.93):
                c = trim(c,(q-t)*.305,(117,90,59),w=.003)
    if part == 'fist':
        band = (P-PALM)@UP
        c = mix(c,tone((113,70,45))*val[:,None],ss(-.018,.034,band)*.79)
    if part == 'hand':
        hx,hy,hz = ((P-LW)@TURN).T
        plates = ss(-.026,.022,hx)*ss(-.09,-.06,hz)
        c = mix(c,tone((111,103,95))*val[:,None],plates)
        c = mix(c,tone((35,27,23)),edge(hz+.052+.29*abs(hy),.003))
    if part == 'legs':
        c = trim(c,z-.574-.047*ss(.076,0,abs(x-.1)),w=.005)
        c = trim(c,z-.93-.40*(x-.103), w=.004)
        c = mix(c,tone((38,32,30)),ss(.012,.09,y)*.89)
        wrap = ss(.028,.089,y)*ss(.75,.6,z)
        c = mix(c,tone((19,17,17)),edge((z-.085*nx)%.039-.018,.005)*wrap)
    if part == 'shin':
        c = trim(c,z-.52-.02*ss(.036,.086,abs(x-.097)), w=.007)
        c = trim(c,z-.48+.011*nx, (87,60,31), w=.004)
        c *= (1+.046*ss(.026,.106,y))[:,None]
    if part == 'boot':
        c *= (.71+.18*ss(-.15,-.08,y))[:,None]
        c = trim(c,z-.077-.21*(y+.113), (148,137,121), w=.005)
        c = mix(c,tone((32,26,22)),ss(.019,.013,z))
        c = mix(c,tone((197,154,87))*val[:,None],ss(-.157,-.188,y)*ss(.014,.028,z))
        for t in (.109,.151):
            c = trim(c,z-t-.42*np.minimum(0,y+.038), (166,130,75), w=.004)
    if part == 'cuff':
        c *= (1.12+.89*(grain-.5))[:,None]
        c = trim(c,z-.273-.01*np.cos(2*np.arctan2(x-.086,.02-y)),(182,152,114),w=.007)
    # 甲冑の擦り傷は刃でこすった細い筋と、へこみの縁だけに置く。
    drag = noise(np.c_[76*x+37*z, y*45, 7*z])
    scratch = ss(.76,.87,drag)*ss(.54,.69,pit)*steel
    c = mix(c,tone((62,46,36)),scratch*.66)
    c = mix(c,tone((223,206,181)),ss(.87,.96,drag)*scratch*.82)
    stains = ss(.52,.71,noise(P*7+8))*ss(.58,.75,pit*.35+grain*.65)
    if part in ('spikes','breast','brace','swordbrace') or (part=='legs' and side==1):
        spray = ss(.63,.84,grain+.21*(pit-.48))*ss(.46,.68,noise(P*9+3))
        stains += .93*spray*steel
        if part == 'legs':
            stains += ss(.61,.83,grain)*ss(.115,.17,x)*ss(.57,.76,z)*ss(-.01,-.056,y)
    c = mix(c,tone((73,18,11)),stains*(1-.7*hide))
    return mix(c,tone((251,232,210)),.17*ss(.73,.89,grain)*steel)


def paint(part, P, N, C, noise):
    if part == 'head':
        return facepaint(P,N,noise)
    if part == 'hair':
        x,y,z = P.T
        strand = noise(P*[124,118,37])
        c = mix(C*.45,tone((50,50,51)),.67*strand+.31*N[:,2])
        bangs = ss(-.052,-.085,y)*ss(1.808,1.76,z)
        stripes = np.cos(451*(x-.012*np.sin(17*z)+.16*(z-1.745)))
        c *= (1 + bangs*(.46*stripes-.09) + .31*(noise(P*[245,195,62])-.5))[:,None]
        return c
    if part in ('blade','grip'):
        return swordpaint(part,P,N,noise)
    if part in ('cape','collar'):
        return clothpaint(part,P,N,noise)
    if part == 'sprites':
        x,y,z = P.T
        wing = ss(.52,.71,C[:,2])
        feather = np.sin(672*(z-.48*abs(x-.17)))
        C = mix(C,tone((121,168,211)),.36*wing*(.55+.45*feather))
        eye = ss(.004,.001,np.hypot(abs(x-.15)-.007,z-1.605))*ss(-.052,-.058,y)
        C = mix(C,tone((38,30,26)),eye)
        C = mix(C,tone((73,45,31)),ss(1.483,1.465,z))
        C = mix(C,tone((134,79,54)),ss(1.541,1.527,z)*ss(1.487,1.51,z)*.74)
        return mix(C,tone((211,161,91)),ss(.004,.001,abs(z-1.538))*ss(.035,.024,abs(x-.16)))
    if part in ('padding','knees'):
        return C
    return platepaint(part,P,N,C,noise)


def detail(part, HP, HN, Scales, noise):
    if part.endswith(('L','R')):
        part = part[:-1]
    rough = {'cape':.91,'collar':.89,'head':.68,'hair':.73,'belt':.71,'cuff':.92,
             'sprites':.7,'padding':.89,'blade':.52,'fist':.71,'hand':.56}.get(part,.38)
    def sample(q):
        if part == 'cape':
            a,b = folds(q[:,0], q[:,2])
            height = .004*a+.002*b+.0012*noise(q*81)
        elif part == 'hair':
            height = .0026*noise(q*[130,104,25])
        elif part == 'head':
            height = .00021*noise(q*95)
        else:
            height = (.0017 if rough>.60 else .00085)*noise(q*65)
        return height, np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough)
    return sample

