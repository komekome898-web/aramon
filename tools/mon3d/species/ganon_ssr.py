"""冥王鳥。金の雷紋が走る黒い翼と四本の尾、額と胸には緋色の宝石。
翼・炎・尾はヒノトリの閉じた羽断面を使う。羽軸に沿った色と、
隣り合う羽をまたぐ模様を分けて、裏側にも同じ金の帯が回るようにする。
"""
import numpy as np
from scipy.spatial import cKDTree

from phoenix import BONES as BASE_BONES, BONE_R as RADII, MOTION, Plume
from sculpt import Part, Blade, rot, smoothstep as ss, spline


NAME = 'ganon_ssr'
CRISP = True
EXTRA = {'glow': .58, 'dim': .43, 'bound': 2.15}
SHADE = (.59, .49, .50)

BONES = {
    **BASE_BONES,
    'neck': ('chest', (0, -.035, 1.065), (0, -.080, 1.217)),
    'head': ('neck', (0, -.080, 1.225), (0, -.315, 1.265)),
    'jaw': ('head', (0, -.258, 1.199), (0, -.417, 1.118)),
    'thighL': ('hips', (.157, .001, .681), (.196, -.065, .505)),
    'shinL': ('thighL', (.196, -.065, .505), (.235, -.054, .367)),
    'footL': ('shinL', (.235, -.054, .367), (.253, -.190, .332)),
    'wingAL': ('chest', (.159, .054, 1.101), (.482, .080, 1.260)),
    'wingBL': ('wingAL', (.482, .080, 1.260), (.87, .121, 1.534)),
    'wing1L': ('wingBL', (.87, .121, 1.534), (1.474, .187, 2.023)),
    'cape1': ('hips', (0, .220, .697), (0, .405, .453)),
    'cape2': ('cape1', (0, .405, .453), (0, .625, .406)),
}
BONE_R = {**RADII, 'cape1': .42, 'cape2': .43, 'thigh': .096, 'foot': .075}
TEXEL = {
    'head': 1.94, 'mask': 2.6, 'beak': 1.6, 'jaw': 1.24, 'mane': 1.05,
    'body': 1.22, 'legs': 1.10, 'claws': 1.19, 'medal': 2.2, 'crystal': 1.46,
    'cover': .84, 'flight': 1.02, 'leading': .80, 'mantle': 1.28, 'nape': 1.19,
    'tails': 1.00, 'finial': 1.6, 'horn': 1.31, 'clasp': 1.54, 'cuirass': 1.32,
}
PALETTE = {
    'skin': (45, 39, 41), 'coal': (16, 12, 15), 'ash': (72, 65, 68),
    'wine': (59, 7, 25), 'fire': (238, 46, 1), 'ember': (133, 15, 2),
    'hot': (255, 111, 2), 'amber': (248, 174, 22), 'light': (255, 244, 171),
    'gold': (189, 123, 23), 'bronze': (100, 48, 7), 'garnet': (88, 7, 10),
    'red': (205, 7, 5), 'rose': (254, 118, 90), 'claw': (42, 27, 56),
    'ink': (12, 6, 10), 'mouth': (62, 8, 11),
}
TRUNK = ['hips', 'spine', 'chest', 'neck']
WINGS = ['wingA', 'wingB', 'wing1']
TAIL = ['tail1', 'cape1', 'cape2']


def mix(c, rgb, amount):
    return c + (np.asarray(rgb) / 255. - c) * np.clip(amount, 0., 1.)[:, None]


class Feather(Plume):
    """羽弁の縁・軸・先端を区別し、曲がった部品の彩色にも使う。"""

    def mesh(self, half=False):
        # 長い羽は羽軸方向の標本を増やしてから色と法線を焼く。
        path = self.path
        if self.name in ('flight', 'tails', 'finial', 'horn', 'crystal'):
            self.path = spline(path, 2)
        p, t = super().mesh(half)
        self.path = path
        self.tree = cKDTree(p)
        return p, t

    def material_weights(self, P, names):
        d, i = self.tree.query(P, k=4)
        a = 1. / (.0001 + d)
        t, u, v = np.einsum('ijk,ij->ki', self.coords[i], a / a.sum(1, keepdims=True))
        w = np.zeros((len(P), len(names)))
        w[:, names.index('skin')] = 1

        def tint(color, alpha):
            alpha = np.clip(alpha, 0., 1.)
            w[:] *= 1. - np.asarray(alpha)[..., None]
            w[:, names.index(color)] += alpha

        m = abs(u)
        if self.name in ('flight', 'leading', 'cover', 'mantle', 'tails', 'bib', 'nape'):
            # 羽弁は左右で明度を変え、羽枝は細く、縁は黒く落とす。
            tint('ash', .29*ss(-.12, .20, u) + .18*ss(.8, .18, m))
            tint('coal', .67*ss(.45, .97, m) + .18*ss(.28, .02, t) + .32*ss(.84, .98, t))
            tint('coal', .36*ss(.105, .01, m))
            tint('ash', .27*ss(.125, .01, abs(u-.12)) + .15*np.sin(61*t-8*m))
            if self.name == 'flight':
                # 一枚ごとの風切羽に、先に向かって細く消える橙色の裂け目。
                d = abs(u + .05 - .32*np.clip(61*(t-.776), -1, 1) + 1.1*(t-.776))
                flare = d + 3.96*abs(t-.776)
                tint('ember', ss(.68, .24, flare))
                tint('fire', ss(.51, .19, flare))
                tint('hot', ss(.34, .11, flare))
                tint('amber', ss(.19, .04, flare))
            elif self.name == 'cover':
                mark = .01 + .21*np.cos(t*17)
                r = abs(u-mark)
                pulse = abs((t*5.8)%1-.5)
                tint('ember', .7*ss(.23, .01, r)*ss(.18, .39, t))
                tint('hot', .92*ss(.31, .01, pulse+r)*ss(.32, .72, t))
            elif self.name == 'tails':
                # 尾の両脇には一段ずつずらした鱗状の小羽。軸に沿って火の粉を残す。
                a = t*15.4 + .08*np.cos(14*t)
                phase = (a+.72*m) % 1
                seam = np.minimum(phase, 1-phase)
                vane = abs(m-.54)
                edge = abs((a-.53*vane+.41) % 1-.5)
                tint('ash', .70*ss(.13, .70, phase)*ss(.88, .29, m))
                tint('coal', .91*ss(.24, .015, seam) + .31*ss(.62, .96, m))
                tint('ash', .53*ss(.39, .06, vane)*ss(.16, .38, edge))
                tint('ink', .81*ss(.26, .041, edge)*ss(.28, .57, m))
                tint('ember', .77*ss(.143, .015, seam)*ss(.75, .17, m))
                tint('ember', .59*ss(.17, .012, m))
                tint('fire', ss(.22, .028, seam+.37*m))
                tint('amber', ss(.12, .025, seam+.46*m))
        elif self.name == 'mane':
            # 黒赤の縁を残し、重なりの内側から炎色の小さな山を出す。
            tint('ember', 1.)
            tint('wine', .65*ss(.59, 1., m))
            tint('red', .87*ss(.98, .35, m))
            tongue = abs(u-.08) + 1.9*abs(t-.52)
            tint('fire', ss(.89, .57, tongue) + .30*ss(.3, .65, t))
            tint('hot', .79*ss(.50, .30, tongue)*ss(.86, .40, t+.40*m))
            tint('red', .68*ss(.74, .85, t+.31*m))
            tint('amber', .62*ss(.21, .08, abs(u-.08)+1.1*abs(t-.43)))
            tint('garnet', .87*ss(.69, .99, m) + .52*ss(.30, .09, t))
        elif self.name in ('beak', 'jaw'):
            tint('gold', 1.)
            tint('amber', .91*ss(.03, .47, v))
            tint('bronze', .78*ss(.54, .93, m))
            tint('light', .90*ss(.11, .005, m) + .65*ss(.56, .21, t))
            tint('mouth', ss(.096, .015, v))
        elif self.name == 'claws':
            tint('claw', 1.)
            tint('ink', .84*ss(.23, -.67, u) + .52*ss(.58, 1., t))
            tint('ash', .48*ss(.33, .01, abs(v-.11))*ss(.19, .92, u))
        elif self.name == 'horn':
            tint('garnet', 1.)
            tint('wine', .78*ss(.49, .08, t))
            facet = t - .48 - .15*abs(u+.06)
            tint('red', ss(-.015, .01, facet))
            tint('ember', .88*ss(.65, 1., m))
            tint('fire', .78*ss(.32, .73, t)*ss(.68, .19, m))
            tint('rose', ss(.137, .01, abs(u+.115)) * ss(.23, .52, t))
            tint('light', ss(.083, .001, abs(u+.115)) * ss(.44, .80, t))
        elif self.name in ('finial', 'crystal'):
            tint('garnet', 1.)
            # 上側の切子面と下側の暗い反射を、白い稜を境に切り替える。
            f = t-.515-.135*m
            axis = abs(m-.56)
            tint('ink', .79*ss(.49, .10, t) + .60*ss(.56, .94, m))
            tint('red', .51*ss(.43, .73, t)*ss(.91, .11, m))
            tint('wine', .8*ss(-.015, .01, f)*ss(.16, .6, m))
            tint('rose', .55*ss(-.02, .016, f)*ss(.16, .42, m)*ss(.95, .78, m))
            tint('red', .6*ss(.62, .82, t)*ss(.68, .40, m))
            tint('rose', .64*ss(.09, .01, axis)*ss(.31, .68, t))
            tint('rose', .72*ss(.07, .006, m)*ss(.56, .86, t))
            tint('light', .91*ss(.078, .006, axis)*ss(.52, .80, t))
            tint('rose', .62*ss(.053, .003, abs(t-.55-.16*m)))
            if self.name == 'finial':
                # 尾の金具は根元と両縁から石を抱き、背側には鋭い稜を渡す。
                tint('wine', .69*ss(.41, .84, m))
                tint('red', .91*ss(.71, .07, m)*ss(.22, .45, t))
                cut = t-.57+.35*u
                tint('garnet', .68*ss(.03, -.02, cut))
                tint('red', .9*ss(.23, .09, abs(cut-.045)+.18*m))
                tint('wine', .82*ss(.71, .84, t-.15*m))
                tint('garnet', .71*ss(.42, .78, abs(u-.14)+1.54*abs(t-.58)))
                tint('rose', .91*ss(.29, .15, abs(u-.19)+3.2*abs(t-.63)))
                tint('light', ss(.20, .06, abs(u-.19)+2.9*abs(t-.63)))
                band = np.minimum(t-.239-.25*m, .971-t-.15*m-.082*ss(.30, .015, m))
                band = np.minimum(band, .793-m)
                band = np.minimum(band, abs(t-.35)-.085+.21*m)
                rib = m+.22*(t-.38)-.215
                band = np.minimum(band, rib+.31*ss(.01, -.2, v))
                band = np.minimum(band, .41*abs(m-.34)+1.18*abs(t-.44)-.103+ss(.01, -.2, v))
                tint('ink', ss(.044, .012, band))
                tint('bronze', ss(.01, -.009, band))
                tint('gold', ss(-.013, -.044, band)*(.47+.5*ss(-.5,.1,u)))
                tint('amber', ss(.0, -.019, band)*ss(-.056, -.03, band))
                tint('light', .78*ss(.03, .006, abs(band+.027))*ss(-.25, .69, u))
        return w


def parts():
    return [*torso(), *head(), *wings(), *feet(), *tails(), *jewels()]


def sheets():
    return []


def torso():
    b = Part('body', voxel=.0055, tris=576)
    b.bones = TRUNK
    b.ball((0, .002, .904), (.244, .241, .329))
    b.ball((0, -.028, 1.071), (.232, .21, .202), k=.062)
    b.ball((0, -.027, 1.190), (.170, .17, .178), k=.054)
    b.ball((0, .041, .728), (.188, .207, .217), k=.057)
    b.cone((.145, -.006, .742), (.202, -.035, .559), .113, .097, k=.042, mirror=True)
    for a, end, w, normal in [
        ((.173, -.042, .665), (.224, -.079, .431), .086, (.4, -1, 0)),
        ((.186, -.009, .708), (.275, -.002, .51), .085, (1, -.3, 0)),
        ((.168, .026, .644), (.169, .105, .468), .081, (.3, 1, 0)),
        ((.033, -.083, .674), (.067, -.103, .459), .107, (.1, -1, 0)),
        ((.119, .131, .833), (.174, .202, .572), .082, (.45, 1, 0)),
        ((.165, .075, .933), (.255, .125, .697), .083, (.8, .5, 0)),
    ]:
        b.add(Blade(a, end, w, .002, .063, .003, normal), k=.023, mirror=True)
    yield b

    # 胸元と下腹の尖った羽。中央の一枚は長く、脇は腿の金具にかぶせる。
    for x, end, w in [(0, (0, -.106, .396), .109), (.100, (.132, -.139, .481), .087)]:
        yield Feather('bib', 68, TRUNK, [
            (x*.5, -.167, .937, 0, 0), (x, -.201+x*.24, .722, w, .067),
            (*end, 0, 0)], (-3*x, 1, 0), mid=x == 0)
    # 縁を折り返した背羽。背骨から肩へ流し、下側ほど長くする。
    for z, y, x, tip, w in [
        (1.173, .142, .24, 1.104, .064), (1.084, .189, .259, .966, .078),
        (.993, .225, .243, .838, .084), (.895, .233, .236, .712, .081),
        (.796, .230, .193, .565, .073), (.708, .211, .133, .497, .066),
    ]:
        yield Feather('mantle', 52, TRUNK, [
            (.006, y-.055, z+.075, 0, 0), (.104, y, z, w, .041),
            (x, y-.067, tip, 0, 0)], (.55, 1, .31))

    cuff = Part('cuirass', voxel=.0034, tris=188, soft=.002)
    cuff.bones = TRUNK
    cuff.ball((.237, -.108, .665), (.058, .039, .077), rot(0, -10, 35), mat='gold')
    for x, y, z in [(.182, -.164, .707), (.23, -.162, .752), (.291, -.085, .748)]:
        cuff.cone((.235, -.119, .635), (x, y, z), .036, .002, k=.004, mat='gold')
    cuff.cone((.248, -.134, .648), (.256, -.110, .576), .040, .002, k=.004, mat='gold')
    yield cuff


def polygon(x, z, outline):
    """折れ線で囲まれた内側を負にする。面の輪郭と彫金の両方に使う。"""
    inside = np.zeros(np.broadcast_shapes(np.shape(x), np.shape(z)), bool)
    d = np.inf
    a, b = outline[-1]
    for c, e in outline:
        u, v = c-a, e-b
        t = np.clip(((x-a)*u+(z-b)*v)/(u*u+v*v), 0, 1)
        d = np.minimum(d, (x-a-t*u)**2+(z-b-t*v)**2)
        if v:
            inside ^= ((z>b) != (z>e)) & (x < a+u*(z-b)/v)
        a, b = c, e
    return np.where(inside, -np.sqrt(d), np.sqrt(d))


CROWN = [
    (-.022, 1.506), (0, 1.506), (.047, 1.442), (.099, 1.487),
    (.115, 1.427), (.166, 1.444), (.147, 1.387), (.201, 1.384),
    (.155, 1.333), (.188, 1.303), (.126, 1.272), (.106, 1.289),
    (.130, 1.321), (.105, 1.340), (.045, 1.288), (0, 1.257), (-.022, 1.257),
]


class Diadem:
    """額の丸みに沿って側頭部へ回り込む、縁に面取りを入れた冠。"""

    def bounds(self):
        return np.array([-.21, -.4, 1.24]), np.array([.21, -.16, 1.53])

    def dist(self, x, y, z):
        r = polygon(abs(x), z, CROWN)
        plane = -.339 + 2.81*x*x + .245*(z-1.31) + 1.14*(z-1.31)**2
        h = abs(y-plane) - .026
        return np.maximum(np.maximum(h, r), .707*(r+h+.012))


def head():
    h = Part('head', voxel=.003953, tris=366, bone='head')
    h.ball((0, -.128, 1.276), (.178, .204, .187))
    h.ball((0, -.034, 1.305), (.212, .199, .225), k=.035)
    h.ball((0, -.128, 1.192), (.153, .172, .111), k=.031)
    yield h

    m = Part('mask', voxel=.00263, tris=380, bone='head', soft=.002)
    m.add(Diadem(), mat='gold')
    m.add(Blade((.036, -.339, 1.281), (.137, -.250, 1.374),
                .014, .022, .019, .007, (.45, -.85, .12)), k=.006, mat='gold')
    yield m
    # 上下の嘴は断面の平らな側を合わせる。下顎だけが咆哮で回転する。
    yield Feather('beak', 144, ['head'], [
        (0, -.218, 1.205, 0, 0), (0, -.302, 1.197, .083, .065),
        (0, -.364, 1.184, .061, .052), (0, -.413, 1.141, 0, 0)],
        (0, 0, 1), mid=True, power=1.65)
    yield Feather('jaw', 92, ['jaw'], [
        (0, -.213, 1.185, 0, 0), (0, -.299, 1.184, .079, .042),
        (0, -.354, 1.157, .052, .035), (0, -.401, 1.104, 0, 0)],
        (0, 0, -1), mid=True, power=1.7)
    # 外へ反り返る炎。頭頂では奥へ流し、頬の下では手前へ垂らす。
    for a, b, c, w in [
        ((0, -.173, 1.335), (0, -.204, 1.468), (0, -.108, 1.619), .092),
        ((.038, -.073, 1.318), (.088, -.100, 1.487), (.093, -.016, 1.628), .078),
        ((.037, -.161, 1.309), (.119, -.173, 1.440), (.188, -.086, 1.567), .079),
        ((.068, -.083, 1.318), (.173, -.106, 1.403), (.237, -.035, 1.508), .073),
        ((.076, -.069, 1.279), (.182, -.064, 1.318), (.284, .001, 1.418), .082),
        ((.113, -.096, 1.244), (.205, -.135, 1.262), (.322, -.048, 1.318), .071),
        ((.096, -.163, 1.213), (.196, -.170, 1.223), (.312, -.131, 1.216), .059),
        ((.066, -.144, 1.209), (.182, -.152, 1.190), (.284, -.120, 1.117), .071),
        ((.076, -.143, 1.214), (.163, -.196, 1.148), (.208, -.164, 1.051), .061),
        ((.048, -.191, 1.220), (.122, -.232, 1.159), (.130, -.213, 1.062), .049),
        ((.076, -.273, 1.258), (.102, -.306, 1.224), (.089, -.303, 1.167), .022),
    ]:
        yield Feather('mane', 60, ['head'], [(*a, 0, 0), (*b, w, w*.73), (*c, 0, 0)],
                      (-a[0]*2.1, 1, .025), mid=a[0] == 0)
    for z, x, end, w in [(1.49, .165, 1.497, .056), (1.436, .209, 1.413, .064),
                          (1.381, .235, 1.342, .067), (1.316, .249, 1.273, .065),
                          (1.250, .227, 1.181, .068)]:
        yield Feather('nape', 48, ['head'], [
            (.015, .028, z+.045, 0, 0), (x*.48, .128-(z-1.28)*.39, z, w, .048),
            (x, .053, end, 0, 0)], (.54, 1, .28))


def feet():
    bones = ['thigh', 'shin', 'foot']
    leg = Part('legs', voxel=.0038, tris=404)
    leg.bones = bones
    leg.chain([(.175, -.037, .579, .065), (.198, -.063, .491, .049),
               (.219, -.054, .433, .040), (.235, -.054, .371, .043)],
              n=3, k=.008)
    for x, y, z, dx, length in [(.263, -.185, .346, .018, .095),
                                (.338, -.147, .354, .038, .083),
                                (.189, .028, .338, -.024, .064)]:
        leg.chain([(.235, -.054, .368, .046), (.119+.5*x, .5*y-.032, .375, .031),
                   (x, y, z, .037)], n=3, k=.008)
        # 外へ膨らんでから内側へ巻く鉤爪。爪の根元は指の最終節に沈める。
        s = 1 if y > 0 else -1
        yield Feather('claws', 72 if s > 0 else 108, bones, [
            (x, y-.24*s*length, z+.011, 0, 0),
            (x+dx*.22, y+.14*s*length, z, .030, .030),
            (x+dx*.79, y+.59*s*length, z-.009, .032, .026),
            (x+dx, y+.92*s*length, z-.042, .023, .017),
            (x+dx*.56-.019, y+.94*s*length, z-length, 0, 0)],
            (1, 0, 0), power=1.1)
    yield leg


def tails():
    # 二対の尾の根元は背中側に寄せ、下の組を手前に重ねる。
    for line, end in [
        ([(.038, .122, .858, 0, 0), (.098, .260, .782, .072, .073),
          (.193, .351, .631, .065, .063), (.362, .424, .586, .053, .054),
          (.546, .483, .576, .046, .049), (.717, .527, .695, .059, .050),
          (.814, .555, .761, 0, 0)], (.930, .588, .824)),
        ([(.021, .148, .773, 0, 0), (.053, .337, .638, .064, .067),
          (.138, .498, .447, .058, .058), (.346, .637, .391, .048, .050),
          (.570, .698, .385, .050, .050), (.786, .726, .467, .061, .053),
          (.906, .738, .509, 0, 0)], (1.008, .753, .556)),
    ]:
        yield Feather('tails', 288, TAIL, line)
        a = np.array(line[-2][:3])
        d = np.array(end) - a
        yield Feather('finial', 156, TAIL, [
            (*(a-d*.11), 0, 0), (*(a+.14*d), .067, .068),
            (*(a+.41*d), .083, .076), (*(a+.72*d), .058, .054),
            (*end, 0, 0)], power=1.38)


def span(x, y, z):
    """翼の開いた輪郭から、羽ばたきの余裕をとった静止時の座標へ。"""
    z += .106*ss(.25, .63, x)*(1.-.69*ss(.98, 1.31, x))
    swept = .084*(x-.16) + .097*max(x-.47, 0.) + .15*max(x-.83, 0.)
    return np.array([x + (.12 + .16*ss(.44, .92, x))*(z-1.23) - .021*(x-.24),
                     y, z - swept - .042*(z-1.23)])


def wings():
    # 太い前縁から指先へ。風切羽は手前と奥のどちらからも隙間ができないよう重ねる。
    yield Feather('leading', 208, WINGS, [
        (*span(.079, .045, 1.09), 0, 0), (*span(.223, .062, 1.112), .097, .094),
        (*span(.397, .078, 1.192), .099, .094), (*span(.582, .091, 1.401), .091, .076),
        (*span(.756, .120, 1.608), .095, .068), (*span(.906, .129, 1.794), .072, .051),
        (*span(1.053, .135, 2.071), 0, 0)])
    # 付け根、羽先、最大半幅。外側では羽軸の先が上向きに反る。
    flight = [
        (.137, 1.107, .275, .770, .077), (.162, 1.116, .346, .763, .083),
        (.193, 1.122, .421, .775, .085), (.227, 1.135, .496, .797, .085),
        (.263, 1.143, .586, .843, .091), (.312, 1.161, .665, .889, .094),
        (.355, 1.184, .743, .964, .097), (.404, 1.221, .821, 1.044, .105),
        (.466, 1.261, .901, 1.134, .109), (.530, 1.327, .970, 1.235, .112),
        (.584, 1.383, 1.049, 1.350, .114), (.634, 1.438, 1.136, 1.493, .114),
        (.682, 1.479, 1.215, 1.626, .113), (.716, 1.520, 1.294, 1.844, .107),
        (.750, 1.567, 1.35, 2.121, .108), (.810, 1.641, 1.351, 2.409, .105),
    ]
    for i, (x0, z0, x1, z1, w) in enumerate(flight):
        t = i / (len(flight)-1)
        a = span(x0, .079+.06*t, z0)
        b = span(x1, .239+.072*np.sin(t*np.pi)-.042*t, z1)
        m = .45*a + .55*b
        m += [-.012*t, .008-.044*t, -.009-.105*t**8]
        f = .54*m+.46*b
        f[2] += .027-.046*t**5
        f[0] += .019*t**6
        if i == len(flight)-1:
            m[2] += .039
            f[2] += .035
        h = .035+.012*t
        yield Feather('flight', 60 if i < 6 else 80 if i < 12 else 128, WINGS, [
            (*a, 0, 0), (*(.47*a+.53*m), w*.76, h*.93), (*m, w, h),
            (*f, w*(.545+.031*t), h*.58), (*b, 0, 0)])
    # 両面に重なる小羽。軸をずらし、前縁から中段までに厚みをつける。
    for back in (False, True):
        for x, z, dx, dz, w in [
            (.139, 1.153, .277, .992, .076), (.211, 1.175, .421, 1.059, .088),
            (.285, 1.180, .570, 1.175, .091), (.409, 1.220, .706, 1.337, .097),
            (.512, 1.328, .828, 1.536, .104), (.673, 1.478, 1.029, 1.796, .101),
        ]:
            a = span(x, .074+.055*x, z)
            b = span(dx, (.236 if back else .041)+.058*x, dz)
            m = .48*a+.52*b + [0, .029 if back else -.051, -.025]
            yield Feather('cover', 52, WINGS, [
                (*a, 0, 0), (*m, w, .047), (*b, 0, 0)])

    # 鎌形の角と二股の台座。翼と同じ三節でしなる。
    yield Feather('horn', 156, WINGS, [
        (.495, -.007, 1.241, 0, 0), (.509, -.009, 1.367, .066, .071),
        (.560, -.007, 1.475, .048, .050), (.568, -.021, 1.597, .025, .030),
        (.533, -.014, 1.684, 0, 0)], power=1.30)
    s = Part('clasp', voxel=.0038, tris=412, soft=.002)
    s.bones = WINGS
    s.ball((.502, .010, 1.271), (.082, .103, .090), rot(0, 12), mat='gold')
    s.ball((.495, -.011, 1.314), (.102, .108, .041), rot(0, 10), k=.003, mat='gold')
    for x, z, x1, z1 in [(.41, 1.269, .377, 1.372), (.54, 1.258, .571, 1.312),
                          (.434, 1.204, .414, 1.111), (.516, 1.195, .539, 1.118),
                          (.473, 1.235, .392, 1.207)]:
        s.cone((x+.027, -.043, z+.035), (x1+.027, -.070, z1+.035), .043, .003, k=.006, mat='gold')
    # 角を支える金具の裏側は、背の覆羽を抱く長い二本の爪にする。
    s.ball((.481, .085, 1.367), (.097, .149, .064), rot(0, -32), k=.007, mat='gold')
    s.ball((.468, .167, 1.300), (.095, .088, .062), rot(0, 9), k=.009, mat='gold')
    s.cone((.465, .156, 1.302), (.455, .244, 1.245), .071, .049, k=.006, mat='gold')
    for x, z in [(.391, 1.159), (.505, 1.151)]:
        s.cone((.455, .230, 1.262), (x, .265, z), .036, .002, k=.009, mat='gold')
    yield s


def jewels():
    # 背の結晶列。尖った稜がうなじから尾へ続くように傾ける。
    for x, y, z, h, r, bones in [
        (0, -.014, 1.45, .356, .056, ['head']),
        (0, .090, 1.423, .184, .037, ['head']),
        (0, .124, 1.347, .163, .039, ['head']),
        (0, .161, 1.263, .165, .045, ['head']),
        (0, .170, 1.134, .202, .062, TRUNK),
        (0, .214, 1.038, .160, .052, TRUNK),
        (0, .239, .914, .158, .052, TRUNK),
        (0, .251, .805, .134, .047, TRUNK),
        (0, .275, .717, .104, .040, TRUNK),
        (.165, .121, 1.114, .171, .043, TRUNK),
        (.136, .131, 1.100, .115, .032, TRUNK),
    ]:
        axis = np.array([.46 if x else 0, .16 if z > 1.42 else .56, 1.])
        axis *= h / np.linalg.norm(axis)
        o = np.array([x, y-.033, z-.025])
        yield Feather('crystal', 44 if r < .05 else 60, bones, [
            (*o, 0, 0), (*(o+axis*.33), r*.86, r*.91),
            (*(o+axis*.64), r, r), (*(o+axis), 0, 0)], mid=x == 0, power=1.68)

        # 大きな結晶の根元は小さな石を添えて、背羽との境を割る。
        if x == 0 and .80 <= z <= 1.14:
            bud = o + [.59*r, .026, .007]
            yield Feather('crystal', 32, bones, [
                (*bud, 0, 0), (*(bud+[.26*r, .038, .031]), .026, .025),
                (*(bud+[.78*r, .061, .068]), 0, 0)], power=1.48)

    d = Part('medal', voxel=.002381, tris=474, bone='chest', soft=.001)
    o = np.array([0, -.249, SEAL_Z])
    d.add(Sunburst(), mat='gold')
    d.ball(o, (.112, .053, .112), mat='gold', k=.004)
    d.ball(o+[0, -.030, 0], (.084, .048, .084), mat='red', k=.001)
    yield d


SEAL_Z = .876
FRAME = [
    (-.035, .149), (0, .200), (.049, .148), (.040, .113), (.057, .110),
    (.094, .126), (.086, .092), (.107, .078), (.143, .094), (.166, .124),
    (.157, .066), (.118, .043), (.117, .024), (.135, .010), (.170, .036),
    (.156, -.011), (.133, -.024), (.163, -.051), (.127, -.043), (.111, -.059),
    (.084, -.078), (.067, -.107), (.035, -.106), (.020, -.126),
    (.026, -.147), (0, -.181), (-.035, -.127),
]


class Sunburst:
    """赤い瞳を包む薄い金の縁。外へ行くほど胴の丸みに戻す。"""

    def bounds(self):
        return np.array([-.18, -.30, SEAL_Z-.19]), np.array([.18, -.18, SEAL_Z+.21])

    def dist(self, x, y, z):
        rim = polygon(abs(x), z-SEAL_Z, FRAME)
        plane = -.264+.83*x*x+.66*(z-SEAL_Z)**2
        h = abs(y-plane)-.022
        return np.maximum(np.maximum(h, rim), .707*(h+rim+.014))


def eye(P):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    a = np.arctan2(x, -y-.128)
    t = (a-.199)/.432
    k = np.clip(t, 0, 1)
    top = 1.267+.048*k**.9
    bottom = 1.267-.010*np.sin(np.pi*k)+.005*k+.042*k**4
    d = np.minimum.reduce([top-z, z-bottom, t*.077, (1-t)*.074])
    return d, t, top


def displace(part, P, N):
    if part == 'head':
        d, _, _ = eye(P)
        return .010*ss(-.001, .016, d) - .003*ss(.012, .002, abs(d))
    return np.zeros(len(P))


def metal(N):
    a = .69*N[:, 2] - .29*N[:, 0] - .18*N[:, 1] - .089
    c = mix(np.array([71, 34, 3])/255, (184, 112, 12), ss(-.49, -.04, a))
    c = mix(c, (234, 160, 31), ss(.064, .51, a))
    c = mix(c, (255, 246, 174), .9*ss(.51, .82, a) + .52*ss(.08, .01, abs(a-.26)))
    return c


def face(P, noise):
    z = P[:, 2]
    d, t, upper = eye(P)
    c = plumage(P, 'head', noise)
    c = mix(c, (17, 9, 13), ss(-.048, -.007, d))
    c = mix(c, (6, 86, 89), .84*ss(-.015, -.002, d))
    c = mix(c, (2, 188, 182), ss(-.002, .003, d))
    c = mix(c, (18, 255, 237), ss(.001, .017, d)*ss(.0, .021, upper-z))
    return mix(c, (209, 255, 253), ss(.012, .004, np.hypot((t-.52)*.083, z-1.275)))


def crown(P, N):
    x, z = abs(P[:, 0]), P[:, 2]
    d = -polygon(x, z, CROWN)
    gold = metal(N)
    c = mix(gold, (249, 181, 39), ss(.0, .027, d))
    c = mix(c, (29, 9, 16), ss(.009, .002, d) + ss(.019, .025, d))
    c = mix(c, (108, 9, 48), ss(.024, .034, d))
    # 菱形を三つ組み合わせた額飾り。中心の小粒は胸の上にも繰り返す。
    for cx, cz, size in [(.084, 1.386, .036), (0, 1.391, .065),
                         (.043, 1.354, .036), (0, 1.327, .039)]:
        r = abs(x-cx)+abs(z-cz)*.81
        c = mix(c, (36, 8, 11), ss(size+.009, size+.003, r))
        bright = mix(gold, (255, 223, 103), .27+.44*ss(cz-.01, cz+.01, z))
        c += (bright-c)*ss(size+.003, size-.001, r)[:, None]
        c = mix(c, (255, 255, 187), .73*ss(.005, .001, abs(r-size+.006))*ss(cz, cz+.007, z))
        c = mix(c, (63, 7, 25), ss(size-.009, size-.014, r))
        c = mix(c, (181, 8, 9) if cz < 1.33 else (103, 7, 46),
                ss(size-.015, size-.020, r))
        c = mix(c, (255, 236, 137), ss(.008, .002, r))
    crest = abs(x-.032)+1.1*abs(z-1.389-.68*x)
    c = mix(c, (246, 188, 31), .83*ss(.011, .003, crest))
    return c


def barbs(P, part):
    """羽先から一段下の羽へ乗り換えて、隙間のない千鳥の列を作る。"""
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    if part in ('head', 'nape'):
        y = y+.108
        count, pitch = 13/np.pi, .046
    else:
        count, pitch = 16/np.pi, .061
    back = ss(-.039, .045, y)
    u = np.arctan2(x, -y)*count
    v = z/pitch - .55*u + .057*np.cos(4*u+19*z)
    row = np.floor(v)
    lane = u-.5*row
    m = 2*abs((lane+.5) % 1-.5)
    # 頭側の羽が覆う部分。外へ向かって角を丸める。
    tip = .84*m**1.28
    under = (v-row < tip)
    d = np.where(under, 1.+v-row-.84*(1.-m)**1.28, v-row-tip)
    m = np.where(under, 1-m, m)
    return m, d, back


def plumage(P, part, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    m, d, back = barbs(P, part)
    grain = noise(P*[79, 79, 46])
    # 中央のふくらみ、かすかな羽枝、根元へかぶる影。
    lit = (.64+.34*grain+.098*np.sin(24*d+15*m))
    lit *= (.23+.77*ss(1, .30, m)) * (.24+.76*ss(.02, .28, d)*ss(1.57, .57, d))
    c = mix(np.array([16, 13, 17])/255, (84, 77, 81), lit)
    c = mix(c, (27, 19, 20), .27*ss(.10, .011, m))
    # 背羽は明るい羽軸を挟んで左右の羽枝が走る。
    c = mix(c, (109, 100, 104), .51*ss(.24, .02, abs(m-.17))*back*lit)
    c = mix(c, (13, 10, 13), .63*back*ss(.003, .23, d)*ss(.66, .93, m))
    if part in ('head', 'nape'):
        flame = ss(1.287, 1.495, z+.095*(grain-.5)) * ss(-.30, -.108, y)
        c = mix(c, (125, 21, 0), flame)
        c = mix(c, (250, 85, 1), ss(.17, .84, lit)*flame)
    else:
        spark = (.30+.83*ss(.24, .64, noise(P*17))) * (1.-.65*back)
        hot = (.50+.63*ss(.84, .42, m)) * spark
        c = mix(c, (156, 19, 0), hot*ss(.184, .036, d))
        c = mix(c, (255, 77, 0), hot*ss(.124, .027, d))
        c = mix(c, (255, 99, 0), hot*ss(.317, .048, d+.38*m))
        # 胸の下は赤い筋が左右から合流して山形に見える。
        if part == 'bib':
            wave = (z-1.03*x-.431) % .099
            c = mix(c, (37, 13, 11), .28*ss(.75, .58, z))
            c = mix(c, (245, 63, 0), ss(.018, .004, abs(wave-.031))*ss(.76, .57, z))
    return c


def lightning(P, C, noise):
    # 沿翼方向を s、直交する位置を h とし、表裏の羽に同じ雷紋を渡す。
    x, _, z = P.T
    line = np.array([span(*p) for p in [
        (.210, 0, .947), (.320, 0, .907), (.472, 0, .991), (.593, 0, 1.102),
        (.710, 0, 1.251), (.812, 0, 1.444), (.864, 0, 1.642), (.841, 0, 1.844)]])
    s, h = .716*x+.698*z, .716*z-.698*x
    a, b = line[:, 0], line[:, 2]
    dist = h - np.interp(s, .716*a+.698*b, .716*b-.698*a)
    tip = ss(.79, 1.97, s)
    stripe = abs((s*10.9 - 1.4*(s-1.19)**2) % 1-.5)*2-.5
    d = dist + (.051+.046*tip)*stripe
    fade = ss(.823, .962, s)*ss(1.94, 1.788, s)
    w = (.016+.017*tip)*fade
    C = mix(C, (36, 9, 29), ss(w+.049, w+.034, abs(d+.008))*fade)
    C = mix(C, (90, 11, 56), ss(w+.040, w+.023, abs(d+.009))*fade)
    C = mix(C, (169, 28, 2), ss(.020, .009, abs(d+w+.046))*fade)
    C = mix(C, (255, 110, 4), ss(.011, .003, abs(d+w+.046))*fade)
    gold = mix(np.array([143, 103, 45])/255, (249, 208, 116), .47*tip+.35*noise(P*22))
    C += (gold-C)*ss(w+.004, w-.004, abs(d))[:, None]*fade[:, None]
    # 内側の小さな亀裂は金帯に沿って伸び、ところどころで火花が走る。
    ash = dist - .183 + .033*stripe + .018*np.sin(21*s)
    pulse = abs(np.sin(28*s+.46))
    spark = ss(.929, 1.12, s)*ss(1.82, 1.61, s)
    C = mix(C, (128, 21, 3), .9*spark*ss(.026, .003, abs(ash)))
    C = mix(C, (247, 65, 0), spark*ss(.018, .0, abs(ash)+.014*pulse))
    C = mix(C, (255, 170, 0), spark*ss(.015, .001, abs(ash)+.052*pulse))
    return C


def medal(P, N):
    x, z = abs(P[:, 0]), P[:, 2]-SEAL_Z
    r = np.hypot(x, z)
    c = metal(N)
    rim = -polygon(x, z, FRAME)
    c = mix(c, (94, 41, 4), .69*ss(.010, .002, rim))
    c = mix(c, (255, 232, 118), ss(.009, .002, abs(rim-.013))*ss(.113, .131, r))
    angle = np.arctan2(x, z)
    c = mix(c, (90, 41, 4), ss(.015, .003, abs(r-.114)))
    c = mix(c, (233, 152, 25), ss(.017, .007, abs(r-.102)))
    c = mix(c, (255, 229, 123), ss(.007, .001, abs(r-.095))*ss(-.15, .92, np.cos(9*angle)))
    c = mix(c, (55, 18, 5), ss(.098, .090, r))
    c = mix(c, (18, 4, 8), ss(.090, .081, r))
    c = mix(c, (133, 0, 4), ss(.082, .066, r))
    c = mix(c, (250, 16, 5), ss(.068, .047, r))
    c = mix(c, (255, 130, 7), ss(.047, .022, r))
    c *= (1. - .26*ss(.65, .97, np.sin(18*angle))*ss(.078, .053, r))[:, None]
    c = mix(c, (255, 241, 126), ss(.033, .018, x+z*z*8))
    c = mix(c, (255, 255, 241), ss(.018, .008, np.hypot(x-.019, z-.031)))
    c = mix(c, (7, 3, 10), ss(.019, .012, x+6.6*z*z))
    q = x+.83*abs(z-.146)
    c = mix(c, (255, 219, 88), ss(.045, .030, q))
    c = mix(c, (74, 7, 1), ss(.028, .017, q))
    c = mix(c, (249, 20, 5), ss(.018, .008, q))
    return mix(c, (255, 249, 184), ss(.008, .003, q))


def paint(part, P, N, C, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        return face(P, noise)
    if part == 'mask':
        return crown(P, N)
    if part == 'medal':
        return medal(P, N)
    if part in ('body', 'nape', 'mantle', 'bib'):
        c = plumage(P, part, noise)
        if part == 'mantle':
            c = mix(c, (101, 91, 93), .29*ss(.035, .8, N[:, 2]))
            c = mix(c, (11, 9, 13), .5*ss(-.06, -.72, N[:, 2]))
        return c
    if part in ('flight', 'leading', 'cover'):
        return lightning(P, C, noise)
    if part in ('cuirass', 'clasp'):
        c = metal(N)
        if part == 'cuirass':
            # 腿の鎧の外側へ向かって開く二重の金の山形。
            u = x-.239+.62*(y+.119)
            q = z-.624+1.12*abs(u-.006)
            c = mix(c, (91, 48, 4), ss(.004, -.008, q))
            c = mix(c, (230, 153, 18), ss(.006, .021, q)*ss(.041, .031, q))
            c = mix(c, (255, 230, 111), ss(.011, .002, abs(q-.036)))
            c = mix(c, (102, 51, 1), ss(.008, .003, abs(q-.048)))
            return mix(c, (255, 207, 57), .72*ss(.007, .001, abs(u+.022)))
        u = abs(x-.508+.145*y)
        q = z-1.265 - .43*u
        c = mix(c, (72, 32, 3), ss(.015, .003, abs(q)))
        c = mix(c, (255, 214, 92), ss(.022, .006, abs(q-.023)))
        c = mix(c, (255, 246, 171), ss(.011, .001, abs(q-.015)))
        ridge = z-1.209-.28*u
        c = mix(c, (83, 42, 4), .9*ss(.02, .004, abs(ridge)))
        c = mix(c, (252, 200, 54), ss(.012, .001, abs(ridge-.017)))
        # 翼の反対側へ回る帯は二重の彫り縁。角の下には深い影が落ちる。
        rear = ss(.014, .129, y)
        ring = z + .26*(x-.48) + .12*(y-.15) - 1.355
        flare = ss(.092, .012, abs(x-.466+.15*ring))
        band = mix(metal(N), (124, 63, 5), .39+.28*ss(.027, .068, ring))
        band = mix(band, (71, 32, 2), ss(.017, .005, abs(ring+.010)))
        band = mix(band, (237, 159, 35), ss(.024, .011, abs(ring-.023))*(.56+.42*flare))
        band = mix(band, (255, 238, 154), ss(.011, .002, abs(ring-.032))*flare)
        edge = z-1.266-.59*abs(x-.451)
        band = mix(band, (60, 27, 3), ss(.019, .004, abs(edge+.009)))
        band = mix(band, (230, 151, 19), ss(.022, .007, abs(edge-.017)))
        facet = abs(x-.451)-.44*(1.268-z)
        band = mix(band, (251, 199, 73), ss(.017, .003, abs(facet))*ss(.008, -.036, edge))
        return c + (band-c)*rear[:, None]
    if part == 'jaw':
        c = mix(C, (189, 116, 12), ss(.09, -.49, N[:, 2]))
        return mix(c, (253, 184, 33), ss(-.24, -.68, N[:, 2])*ss(.064, .018, x))
    if part == 'beak':
        nostril = np.hypot(x-.025+.29*(z-1.225), (z-1.225)*.64)
        return mix(C, (45, 23, 6), ss(.008, .004, nostril)*ss(-.30, -.327, y))
    if part == 'legs':
        # 金褐色の脚。足首から指先に向かって、鱗の列を放射状に切り替える。
        c = metal(N)*[.82, .66, .35]
        toe = np.hypot(x-.235, y+.054) + .009*N[:, 2]
        shin = z + .012*N[:, 1] - .006*abs(N[:, 0])
        ridge = np.where(z > .400, shin, toe)
        edge = abs((ridge*26.5+.5) % 1-.5)
        c = mix(c, (216, 131, 6), .44*ss(.05, .31, edge))
        c = mix(c, (60, 26, 2), ss(.215, .053, edge))
        return mix(c, (255, 195, 35), .65*ss(.22, .42, edge)*ss(.75, .28, abs(N[:, 0])))
    if part == 'claws':
        c = mix(C, (14, 8, 18), ss(.365, .251, z))
        stripe = ss(.246, .02, abs(N[:, 0]+.34))*ss(.24, .89, -N[:, 1])
        return mix(c, (168, 116, 188), .92*stripe*ss(.297, .346, z))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = .66 if part in ('body', 'leading', 'flight', 'cover', 'bib',
                              'mane', 'tails', 'nape', 'mantle', 'head') else .49

    def surface(q):
        r = np.full(len(q), .64 if part == 'mask' else rough)
        relief = .0018*noise(q*[74, 74, 41]) if rough > .5 else np.zeros(len(q))
        if part in ('body', 'mantle', 'bib', 'head', 'nape'):
            m, d, _ = barbs(q, part)
            relief += .005*ss(.0, .34, d)*ss(1.03, .14, m)*ss(1.58, .41, d)
        return relief, np.ones(len(q)), np.full(len(q), .5), r
    return surface
