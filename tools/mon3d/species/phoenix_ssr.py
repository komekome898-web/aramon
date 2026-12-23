"""フェニックス SSR。青白い風切羽、結晶の冠と三筋の光の尾。"""
import numpy as np
from scipy.spatial import cKDTree

import phoenix as base
from phoenix import MOTION, mix, sheets
from sculpt import Blade, Part, smoothstep as ss, spline

NAME = 'phoenix_ssr'
CRISP = True
EXTRA = {'glow': 1.92, 'dim': .54, 'bound': 2.15}
SHADE = (.51, .76, .97)
PALETTE = {
    'skin': (42, 229, 255), 'snow': (242, 255, 255), 'ice': (12, 174, 255),
    'blue': (0, 121, 238), 'sky': (1, 134, 245), 'mid': (44, 106, 180),
    'shade': (48, 77, 130), 'rim': (26, 117, 168),
    'aqua': (0, 194, 219), 'foam': (12, 237, 232), 'pool': (1, 153, 181),
    'lake': (10, 115, 155), 'navy': (36, 76, 116),
    'ink': (44, 26, 63), 'violet': (76, 39, 96), 'plum': (100, 36, 110),
    'beak': (130, 53, 148), 'iris': (164, 62, 163), 'rose': (188, 79, 207),
    'bud': (241, 115, 236), 'pearl': (255, 212, 255), 'mouth': (67, 20, 68),
    'leg': (61, 53, 45), 'brown': (43, 31, 31), 'tan': (80, 71, 57),
    'claw': (79, 36, 86), 'mauve': (167, 110, 171), 'mist': (208, 146, 207),
}
COL = {k: np.array(v)/255 for k, v in PALETTE.items()}
BONES = {
    **base.BONES,
    'jaw': ('head', (0, -.272, 1.126), (0, -.390, 1.075)),
    'shinL': ('thighL', (.125, -.074, .54), (.132, -.081, .425)),
    'footL': ('shinL', (.132, -.081, .425), (.135, -.200, .365)),
}
BONE_R = base.BONE_R
TEXEL = {
    'body': 1.15, 'head': 2.72, 'brow': 1.55, 'crest': 1.6,
    'beak': 1.74, 'jaw': 1.3, 'claws': 1.4, 'legs': .95,
    'flight': .97, 'cover': 1.08, 'leading': 1., 'mantle': .96,
    'tail': 1.24, 'collar': 1.12,
}


def parts():
    b = Part('body', voxel=.0055, tris=820)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'tail1']
    b.ball((0, .012, .831), (.269, .236, .271))
    b.ball((0, -.012, 1.019), (.238, .208, .172), k=.06)
    b.ball((0, -.058, 1.12), (.168, .168, .148), k=.05)
    b.chain([(0, .110, .806, .146), (0, .200, .726, .127),
             (0, .287, .618, .067)], k=.042, n=3)
    b.cone((.123, .003, .728), (.137, -.023, .611), .108, .058, k=.034, mirror=True)
    for root, end, w, normal in [
        ((.023, -.168, .747), (.045, -.123, .569), .074, (.12, -1, .1)),
        ((.096, -.145, .751), (.141, -.125, .549), .075, (.50, -.88, .1)),
        ((.149, -.064, .773), (.204, -.064, .572), .084, (.8, -.53, .1)),
        ((.168, .042, .761), (.194, .109, .575), .080, (1, .62, .1)),
        ((.202, -.061, .915), (.256, -.068, .755), .071, (.9, -.51, 0)),
        ((.193, .063, .895), (.240, .138, .716), .063, (.8, .86, 0)),
    ]:
        b.add(Blade(root, end, w, .003, .049, .004, normal), k=.020, mirror=True)
    return [b, *head(), *ruff(), *feet(), *wings(), *tail()]


def head():
    h = Part('head', voxel=.0026, tris=764, bone='head')
    h.ball((0, -.132, 1.207), (.174, .178, .176))
    h.ball((0, -.110, 1.126), (.176, .165, .104), k=.032)
    h.add(Blade((.121, -.163, 1.187), (.207, -.152, 1.198),
                .036, .003, .036, .003, (0, 1, 0)), k=.016, mirror=True)
    yield h
    # 飾り羽は額の前から目尻を持ち上げる。下端は紫のまぶたと重ねる。
    yield Plume('brow', 124, ['head'], [
        (.078, -.296, 1.185, 0, 0), (.106, -.275, 1.243, .019, .018),
        (.158, -.218, 1.275, .026, .021), (.196, -.157, 1.342, 0, 0)],
        (-.66, .91, .05))
    yield Plume('crest', 116, ['head'], [
        (0, -.267, 1.303, 0, 0), (0, -.228, 1.372, .021, .029),
        (0, -.188, 1.450, .034, .046), (0, -.144, 1.557, 0, 0)],
        mid=True, power=1.85)
    # くちばしの上下を別々の楔形にして横からも稜線が通るようにする。
    yield Plume('beak', 168, ['head'], [
        (0, -.207, 1.137, 0, 0), (0, -.282, 1.132, .100, .103),
        (0, -.347, 1.115, .060, .064), (0, -.397, 1.068, 0, 0)],
        (0, 0, 1), mid=True, power=1.92)
    yield Plume('jaw', 112, ['jaw'], [
        (0, -.208, 1.125, 0, 0), (0, -.278, 1.128, .085, .029),
        (0, -.348, 1.104, .048, .025), (0, -.388, 1.067, 0, 0)],
        (0, 0, -1), mid=True, power=1.66)


def ruff():
    # 目の下に水平に張る頬羽と、その奥から胸へ下る襟羽。
    for a, b, c, w, n in [
        ((.071, -.204, 1.195), (.143, -.237, 1.128), (.277, -.166, 1.107), .048, (-.40, 1, 0)),
        ((.054, -.197, 1.158), (.143, -.228, 1.070), (.254, -.182, 1.047), .048, (-.42, 1, 0)),
        ((.046, -.205, 1.124), (.106, -.211, 1.045), (.196, -.146, .996), .046, (-.48, 1, 0)),
    ]:
        yield Plume('cheek', 88, ['head'], [(*a, 0, 0), (*b, w, .043), (*c, 0, 0)], n)
    # 下あごが開く所だけ喉羽を浅くする。
    yield Plume('cheek', 84, ['head'], [
        (0, -.196, 1.145, 0, 0), (0, -.222, 1.049, .101, .031),
        (0, -.258, .958, 0, 0)], mid=True)
    for a, b, c, w, n in [
        ((0, -.163, 1.102), (0, -.218, .944), (0, -.257, .788), .104, (0, 1, 0)),
        ((.068, -.15, 1.092), (.112, -.200, .954), (.112, -.211, .842), .082, (-.47, 1, 0)),
        ((.108, -.099, 1.090), (.193, -.145, .966), (.192, -.149, .829), .084, (-.8, .68, 0)),
        ((.134, -.053, 1.118), (.229, -.092, 1.016), (.306, -.052, .919), .068, (-1, .62, 0)),
        ((.177, -.031, 1.112), (.228, .045, 1.015), (.304, .094, .951), .067, (-1, -.36, 0)),
    ]:
        yield Plume('bib', 88, ['chest', 'neck'], [(*a, 0, 0), (*b, w, .052),
                                                    (*c, 0, 0)], n, mid=a[0] == 0)
    # うなじ。中央の小羽から肩にかかる長い羽までを瓦のように重ねる。
    for x, mid, tip, w in [
        (0, (0, .056, 1.236), (0, .160, 1.109), .084),
        (.076, (.099, .039, 1.267), (.199, .104, 1.207), .045),
        (.058, (.117, .072, 1.199), (.202, .147, 1.151), .065),
        (.026, (.077, .092, 1.155), (.111, .183, 1.088), .070),
    ]:
        yield Plume('nape', 84, ['head'], [(x*.6, -.084, 1.337, 0, 0),
                    (*mid, w, .043), (*tip, 0, 0)], (x*3, 1, .46), mid=x == 0)
    for z, length, lift in [(1.128, .246, .037), (1.075, .311, .015), (1.028, .312, -.04)]:
        yield Plume('collar', 96, ['neck', 'chest'], [
            (.005, .105, z+.096, 0, 0), (.064, .203, z+.043, .050, .042),
            (.164, .207, z+.013, .037, .030), (length, .169, z+lift, 0, 0)],
            (.09, 1, .62))
    yield Plume('nape', 96, ['neck', 'chest'], [
        (0, .102, 1.236, 0, 0), (0, .196, 1.158, .076, .057),
        (0, .236, 1.086, .057, .034), (0, .257, 1.019, 0, 0)], mid=True)


def feet():
    leg = Part('legs', voxel=.0038, tris=516)
    claws = Part('claws', voxel=.0028, tris=324)
    leg.bones = claws.bones = ['thigh', 'shin', 'foot']
    leg.chain([(.126, -.038, .626, .052), (.131, -.071, .541, .042),
               (.133, -.074, .474, .035), (.132, -.081, .428, .037)],
              mat='leg', k=.008, n=3, mirror=True)
    for dx, dy, z in [(-.047, -.082, .412), (.054, -.080, .410), (0, .046, .384)]:
        def toe(t, h, r):
            return (.132 + t*dx, -.081 + t*dy, h, r)
        leg.chain([toe(0, .431, .036), toe(.61, .426 if dy < 0 else .401, .033),
                   toe(1, z, .030)], k=.007, mat='leg', n=3, mirror=True)
        claws.chain([toe(.91, z+.001, .031), toe(1.18, z-.016, .028),
                     toe(1.5, z-(.071 if dy < 0 else .045), .002)],
                    k=.004, mat='claw', n=3, mirror=True)
    yield leg
    yield claws


def wings():
    """翼端の長い二枚へ向かう扇形。前縁より後縁を奥へ流して翼全体を反らせる。"""
    bones = ['wingA', 'wingB', 'wing1']
    yield Plume('leading', 312, bones, [
        (.079, .045, 1.086, 0, 0), (.205, .070, 1.114, .091, .095),
        (.354, .082, 1.144, .075, .089), (.481, .097, 1.224, .075, .086),
        (.623, .106, 1.378, .078, .068), (.767, .117, 1.558, .074, .063),
        (.937, .136, 1.685, .050, .042), (1.126, .164, 1.860, 0, 0)])
    feathers = [
        # 付け根、最も広がる所、先端、半幅
        ((.157, .078, 1.144), (.198, .190, 1.021), (.249, .282, .947), .075),
        ((.170, .080, 1.144), (.262, .202, 1.035), (.346, .306, .969), .086),
        ((.226, .090, 1.151), (.364, .224, 1.046), (.457, .327, 1.002), .089),
        ((.279, .095, 1.168), (.467, .235, 1.076), (.596, .341, 1.036), .093),
        ((.350, .103, 1.182), (.586, .248, 1.127), (.822, .349, 1.106), .097),
        ((.433, .110, 1.232), (.717, .245, 1.210), (.981, .341, 1.204), .091),
        ((.531, .116, 1.308), (.854, .246, 1.327), (1.127, .317, 1.317), .094),
        ((.605, .120, 1.367), (1.004, .218, 1.489), (1.367, .277, 1.612), .112),
        ((.712, .124, 1.490), (1.176, .197, 1.703), (1.510, .223, 1.932), .108),
    ]
    for i, (a, b, c, w) in enumerate(feathers):
        root = .45*np.array(a) + .55*np.array(b)
        root[1] -= .01
        tip = .33*np.array(b) + .67*np.array(c)
        tip[2] -= .023 if i >= 7 else .009
        thick = .036 + .009*ss(4, 8, i)
        taper = .67 if i < 4 else (.53 if i < 7 else .58)
        yield Plume('flight', 108 if i < 4 else (144 if i < 7 else 204), bones, [
            (*a, 0, 0), (*root, w*.78, thick*.85), (*b, w, thick),
            (*tip, w*taper, thick*.54), (*c, 0, 0)])

    # 表の白い覆羽は大きな五枚。先へいくほど羽軸が立ち上がる。
    for a, b, c, w in [
        ((.125, .039, 1.114), (.281, -.013, 1.099), (.500, .032, 1.144), .070),
        ((.301, .047, 1.141), (.463, .008, 1.182), (.686, .073, 1.239), .082),
        ((.408, .048, 1.219), (.622, .015, 1.289), (.887, .099, 1.427), .091),
        ((.512, .075, 1.334), (.765, .040, 1.470), (1.057, .113, 1.573), .088),
        ((.599, .086, 1.433), (.826, .059, 1.616), (1.119, .151, 1.862), .093),
    ]:
        yield Plume('cover', 120, bones, [(*a, 0, 0), (*b, w, .045), (*c, 0, 0)])

    # 背面の中雨覆。風切羽と前縁の両方に少し潜らせ、羽ばたきに追従させる。
    for a, b, c, w in feathers:
        tip = .73*np.array(b) + .27*np.array(c)
        tip[1] += .043
        mid = .51*np.array(a) + .49*tip
        mid[1] += .069
        yield Plume('mantle', 80, bones, [(*a, 0, 0), (*mid, w*.87, .048),
                                           (*tip, 0, 0)])


def tail():
    bones = ['tail1', 'tail2', 'tail3']
    # 三筋の光。菱形の膨らみの間にくびれを作り、両脇は脚をよけて開く。
    yield Plume('tail', 268, bones, [
        (0, .171, .776, 0, 0), (0, .235, .624, .086, .061),
        (0, .273, .545, .047, .041), (0, .310, .480, .081, .045),
        (0, .348, .414, .039, .032), (0, .389, .344, .086, .046),
        (0, .433, .260, .036, .026), (0, .477, .204, .090, .039),
        (0, .507, .151, .037, .022), (0, .525, .092, .078, .031),
        (0, .549, .012, 0, 0)], mid=True, power=1.4)
    yield Plume('tail', 456, bones, [
        (.05, .163, .755, 0, 0), (.122, .259, .630, .114, .079),
        (.200, .306, .559, .090, .067), (.231, .344, .496, .044, .035),
        (.286, .377, .431, .089, .048), (.313, .410, .350, .039, .026),
        (.346, .442, .283, .083, .046), (.352, .463, .209, .038, .023),
        (.367, .490, .147, .075, .033), (.365, .523, .065, 0, 0)], power=1.4)
    # 三筋の根元で合流する光。正面の足の奥は淡い氷色、背側では薄桃の霞。
    yield Plume('mist', 120, bones, [
        (0, .275, .665, 0, 0), (0, .388, .533, .159, .058),
        (0, .443, .457, .213, .064), (0, .481, .392, .147, .051),
        (0, .493, .310, 0, 0)], mid=True)
    yield Plume('mist', 124, bones, [
        (.055, .294, .608, 0, 0), (.136, .398, .536, .091, .066),
        (.211, .468, .435, .088, .065), (.300, .484, .348, 0, 0)])
    for a, c in [
        ((.307, .370, .425), (.345, .344, .518)),
        ((.037, .520, .088), (.078, .538, .027)),
        ((.345, .487, .146), (.308, .508, .069)),
    ]:
        b = np.array(a)*.6 + np.array(c)*.4
        yield Plume('spark', 44, bones, [(*a, 0, 0), (*b, .018, .012), (*c, 0, 0)])
    # 腰を包む短い尾羽。背面では中央を最長に、左右を少し反らせる。
    for x, dx, length, w in [(0, 0, .376, .098), (.053, .140, .312, .073),
                             (.098, .235, .273, .065)]:
        yield Plume('rump', 104, bones, [
            (x, .142, .824, 0, 0), (x*.81+dx*.23, .308, .717, w, .062),
            (dx*.74, .459, .787-length*.7, w*.70, .048),
            (dx, .563, .787-length, 0, 0)], (x*2.5, 1, .6), mid=x == 0)


class Plume(base.Plume):
    """ヒノトリと同じ閉断面。焼く時も羽の曲線に沿った座標を求める。"""
    def __init__(self, name, tris, bones, path, *args, **kwargs):
        # 長い羽の斜めの光沢と細い羽軸を滑らかに焼くため、原型の節を増やす。
        if name in ('flight', 'cover', 'mantle', 'leading', 'bib', 'collar', 'rump'):
            path = spline(path, 3 if name in ('flight', 'mantle') else 2)
        super().__init__(name, tris, bones, path, *args, **kwargs)

    def mesh(self, half=False):
        self.vertices, triangles = super().mesh(half)
        line = spline(self.path, 64)
        axis = np.gradient(line[:, :3], axis=0)
        axis /= np.linalg.norm(axis, axis=1, keepdims=True)
        side = np.cross(axis, self.normal)
        side /= np.linalg.norm(side, axis=1, keepdims=True)
        self.line = line
        self.tree = cKDTree(line[:, :3])
        self.frame = np.stack([side, np.cross(side, axis)], 1)
        return self.vertices, triangles

    def coordinates(self, P):
        if P is self.vertices:
            return self.coords.T
        k = self.tree.query(P)[1]
        line = self.line[k]
        d = np.einsum('nij,nj->ni', self.frame[k], P-line[:, :3])
        u, v = (d / np.maximum(.002, line[:, 3:])).T
        return k/(len(self.line)-1), u, v

    def material_weights(self, P, names):
        t, u, v = self.coordinates(P)
        m, back = abs(u), ss(-.12, .12, v)
        x, y, z = P.T
        w = np.zeros((len(P), len(names)))

        def wash(key, amount=1.):
            a = np.clip(amount, 0, 1)
            w[:] *= 1 - np.asarray(a)[..., None]
            w[:, names.index(key)] += a

        wash('skin')
        if self.name == 'flight':
            # 表は青地に三角形の照り返し。裏は羽軸が透けるように水色で塗り分ける。
            wash('blue')
            wash('mid', .77*ss(.59, .22, t) + .46*ss(.08, -.68, u))
            wash('sky', ss(.19, .86, t))
            flash = abs(u-.22+.79*(t-.53)) + 2.70*abs(t-.492)
            hot = ss(.38, .72, x)*(1-.53*ss(.91, 1.16, x))
            wash('ice', .98*ss(.67, .55, flash)*hot)
            wash('skin', .26*ss(.42, .37, flash)*hot)
            wash('blue', .98*ss(.62, .81, t))
            wash('shade', .67*ss(.74, .91, m)*ss(.99, .60, t))
            slash = abs(u-.58+1.22*(t-.60)) + .81*abs(t-.601)
            wash('ice', .94*ss(.89, 1.10, x)*ss(.27, .18, slash))
            wash('skin', .82*ss(.97, 1.05, x)*ss(.14, .08, slash))
            wash('aqua', back)
            wash('pool', back*(.59*ss(.65, .23, t) + .54*ss(.66, .98, m)))
            wash('foam', back*ss(.18, .76, t)*ss(.94, .38, m))
            wash('pool', back*ss(.95, 1.31, x))
            wash('foam', back*.86*ss(.29, .10, abs(u-.29+.36*t)))
            wash('lake', back*.83*ss(.78, .97, m))
            wash('snow', back*.78*ss(.10, .042, abs(u+.33-.29*t))*ss(.22, .67, t))
            for px, pz, size in [(1.268, 1.722, .025), (1.175, 1.489, .020), (.654, 1.104, .016)]:
                wash('pearl', back*ss(size+.004, size-.004, np.hypot(x-px, z-pz)))
        elif self.name == 'cover':
            wash('ice', .98*ss(.56, .35, x) + .35*ss(.68, .05, t))
            wash('sky', .65*ss(-.22, -.82, u) + .52*ss(.52, .34, x))
            wash('mid', .97*ss(-.46, -.68, u))
            wash('shade', .86*ss(-.67, -.85, u))
            wash('snow', .98*ss(.23, .34, u-.66*(t-.7))*ss(.42, .65, x))
            wash('snow', .82*ss(.84, .95, t))
            wash('ice', .36*ss(.15, .04, abs(u-.18+.56*(t-.7))))
        elif self.name == 'leading':
            wash('sky', .76*ss(.04, -.83, u))
            wash('shade', .88*ss(-.23, -.71, u))
            wash('snow', .97*ss(.19, .69, u))
            wash('aqua', back)
            # 背面前縁に続く小雨覆。波形の縁とその直上の細い光を別色にする。
            wash('pool', back*(.74*ss(.4, -.58, u) + .5*ss(.1, .98, m)))
            wash('foam', back*.84*ss(.18, .74, u))
            for i, edge in enumerate((-.21, .21, .60)):
                phase = np.pi*((14+i)*t + .37*u + i*.32)
                scallop = u + .24*abs(np.sin(phase))**.77 - edge
                wash('lake', back*.88*ss(.088, .018, abs(scallop)))
                wash('foam', back*.95*ss(.19, .07, abs(scallop-.18)))
                barb = ss(.29, .06, abs(np.sin(phase)))
                wash('rim', back*.80*barb*ss(-.10, .07, scallop)*ss(.42, .19, scallop))
            wash('skin', back*.72*ss(.86, .985, u))
        elif self.name == 'mantle':
            wash('aqua')
            wash('pool', .8*ss(.52, .96, m) + .68*ss(.57, .17, t))
            wash('foam', .70*ss(.90, .33, m)*ss(.31, .59, t))
            wash('lake', .86*ss(.77, .98, m) + .48*ss(.86, .98, t))
            wash('rim', .77*ss(.15, .03, abs(u+.24-.33*t))*ss(.2, .56, t))
            wash('foam', .98*ss(.23, .08, abs(u-.49+.32*t)))
            scallop = t - .062*np.cos(4.1*u+1.1) + .037*u
            wash('lake', .54*ss(.047, .013, abs(scallop-.48)))
            wash('foam', .8*ss(.078, .023, abs(scallop-.42)))
            glint = np.hypot((t-.645)*2.8, u-.43)
            wash('pearl', ss(.31, .24, glint)*ss(.28, .51, x)*ss(.83, .65, x))
        elif self.name in ('nape', 'collar', 'rump'):
            wash('aqua')
            wash('pool', .7*ss(.32, .92, m) + .45*ss(.6, .13, t))
            wash('lake', .75*ss(.7, .97, m) + .6*ss(.5, .1, t))
            wash('foam', .94*ss(.62, .19, m)*ss(.21, .50, t))
            wash('navy', .75*ss(.88, 1., m))
            wash('skin', .83*ss(.17, .04, abs(m-.45+.46*(t-.5))))
            if self.name == 'collar':
                wash('navy', .73*ss(-.47, -.84, u))
                wash('foam', .81*ss(.04, .37, u)*ss(.95, .56, t))
                wash('lake', .63*ss(.12, .05, abs(u-.42+.41*t)))
            if self.name == 'nape':
                wash('lake', .62*ss(.18, .04, abs(m-.89+.76*(t-.44)))*ss(.25, .62, t))
                wash('foam', .88*ss(.26, .08, abs(m-.62+.60*(t-.44))))
            if self.name == 'rump':
                wash('lake', .60*ss(.74, .94, t))
                wash('foam', .74*ss(.13, .03, abs(u-.30+.41*(t-.5))))
                wash('pool', .70*ss(.15, .04, abs(u+.53-.56*(t-.5))))
        elif self.name in ('bib', 'cheek'):
            wash('ice', .74*ss(.13, .8, m) + .62*ss(.06, .55, t))
            wash('sky', .54*ss(.52, .89, m))
            wash('mid', .84*ss(.68, .94, m))
            wash('skin', .94*ss(.35, .83, t)*ss(.72, .18, m))
            wash('snow', .66*ss(.43, .31, m+.22*t)*ss(.3, .5, t))
            if self.name == 'cheek':
                wash('snow', .62*ss(.78, .47, m) + .25*ss(.82, .98, t))
            else:
                wash('mid', .72*ss(.76, .96, t))
                wash('sky', .68*ss(.12, .033, abs(m-.67+.80*(t-.5)))*ss(.38, .52, t))
                wash('skin', .90*ss(.57, .24, m)*ss(.26, .51, t))
                wash('ice', .72*ss(.09, .01, u)*ss(.01, .22, t)*ss(.86, .63, t))
        elif self.name == 'brow':
            wash('ice', .65*ss(.28, -.35, u))
            wash('ink', ss(-.40, -.78, u))
            wash('snow', .8*ss(.09, .68, u))
        elif self.name == 'crest':
            wash('rose')
            wash('violet', .57*ss(.42, .12, t) + .57*ss(.69, .98, m))
            wash('bud', .82*ss(.29, .04, m))
            wash('pearl', ss(.68, .76, t-.16*m))
            wash('snow', .91*ss(.112, .021, m)*ss(.36, .71, t))
        elif self.name == 'beak':
            wash('beak')
            wash('plum', .55*ss(.49, .55, t-.19*m))
            wash('iris', .43*ss(.38, .26, t+.22*m))
            wash('iris', .69*ss(.29, .06, m) + .55*ss(.67, .93, m))
            wash('bud', .90*ss(.142, .048, m)*ss(.79, .37, t))
            wash('pearl', ss(.117, .045, m)*ss(.65, .52, t))
            wash('plum', ss(.18, .0, v))
            wash('mouth', ss(.04, -.06, v))
        elif self.name == 'jaw':
            wash('plum')
            wash('beak', .84*ss(.17, .71, t))
            wash('mouth', ss(.25, .05, v))
        elif self.name == 'mist':
            wash('ice')
            wash('sky', ss(.53, .41, z))
            wash('mid', .67*ss(.56, .95, m))
            wash('mauve', back)
            wash('mist', back*ss(.97, .51, m))
            wave = z-.455+.037*np.sin(x*21)
            wash('bud', back*.64*ss(.058, .025, abs(wave)))
            wash('pearl', back*.87*ss(.042, .025, abs(wave+.043)))
            wash('rose', .75*ss(.86, .98, m))
        elif self.name == 'spark':
            wash('rose')
            wash('pearl', .86*ss(.05, .93, t))
        elif self.name == 'tail':
            wash('snow')
            wave = np.sin(46*z - .21*u)
            wash('skin', .95*ss(.91, .24, m)*ss(.19, .83, wave))
            wash('ice', .60*ss(.31, .63, z))
            wash('bud', ss(.51, .62, m))
            wash('rose', ss(.60, .79, m))
            wash('mauve', back)
            wash('mist', back*ss(.93, .38, m))
            wash('pearl', back*.81*ss(.22, .00, abs(u-.17-.10*np.sin(z*22))))
            star = np.sqrt(abs(z-(.153 if not self.mid else .205))) + .20*np.sqrt(m)
            wash('rose', back*ss(.31, .23, star))
            wash('pearl', back*ss(.22, .16, star))
            wash('snow', ss(.085, .019, z))
        return w


def orbit(P):
    # 目頭から目尻まで球面上の角度で取る。下まぶたはほぼ水平。
    x, y, z = P.T
    t = (np.arctan2(abs(x), -(y+.132)) - .479) / .745
    k = np.clip(t, 0., 1.)
    top = 1.177 + .075*(1 - (1-k)**2.18)
    low = 1.177 + .015*k**2.2
    outer = .132*(1-t) + .71*(z-1.237)
    bottom = np.minimum(outer, z-low) - .005*ss(.019, 0., abs(outer-z+low))
    d = np.minimum.reduce([top-z, bottom, .136*t])
    return t, top, d


def displace(part, P, N):
    if part == 'head':
        _, _, d = orbit(P)
        return .009*ss(.0, .027, d) - .003*ss(.008, .001, abs(d))
    return np.zeros(len(P))


def paint(part, P, N, C, noise):
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]

    def tint(key, amount):
        nonlocal C
        C = mix(C, COL[key], amount)

    if part == 'head':
        back = ss(-.147, .016, y)
        t, top, d = orbit(P)
        tint('snow', .09*ss(.05, .77, N[:, 2]))
        tint('aqua', back)
        tint('pool', .81*back*ss(.68, -.4, N[:, 2]))
        tint('ice', .82*ss(.65, .94, abs(N[:, 0])))
        flick = abs(z-1.180-.34*(x-.161))
        tint('mid', .88*ss(.009, .002, flick)*ss(.144, .173, x)*ss(-.11, -.158, y))
        # 額の反射と、まぶたの上に沿う細い羽筋。
        flash = abs(x-.041-.27*(z-1.337)) + .41*abs(z-1.337)
        tint('snow', ss(.029, .022, flash)*ss(-.13, -.21, y))
        for dx, slope in [(.077, .31), (.084, .45)]:
            tint('sky', .78*ss(.007, .002, abs(x-dx-slope*(z-1.228)))
                 *ss(1.312, 1.263, z)*ss(1.20, 1.23, z)*ss(-.16, -.25, y))
        tint('rim', ss(-.017, -.009, d))
        tint('violet', ss(-.010, -.005, d))
        tint('ink', ss(-.006, -.003, d+.006*ss(-.015, .001, z-top)))
        # 紫の上影、光を含む桃色、白い縦長の映り込み。
        iris = mix(COL['violet'], COL['iris'], ss(.007, .043, top-z))
        iris = mix(iris, COL['bud'], .63*ss(.26, .05, abs(t-.57))*ss(.008, .032, top-z))
        glint = np.hypot((t-.566)/.093, (z-1.207)/.022)
        iris = mix(iris, COL['pearl'], ss(1.19, .79, glint))
        iris = mix(iris, COL['snow'], ss(.87, .33, glint))
        C = mix(C, iris, ss(-.001, .004, d))
    elif part == 'body':
        back = ss(.004, .145, y)
        tint('ice', .7*ss(.04, -.76, N[:, 2]) + .64*ss(.72, .94, z))
        tint('mid', .65*ss(.735, .854, z)*ss(.08, -.19, y))
        tint('aqua', back)
        tint('foam', .82*back*ss(.28, .01, x)*ss(.69, 1.02, z))
        # 腹は大きな白い筆跡、背中はうなじから段々小さくなる青い縁。
        for px, pz, w, h, slope in [(.024, .662, .056, .084, .037), (.093, .707, .067, .094, -.027),
                                    (.171, .716, .045, .105, -.017), (.204, .779, .029, .070, -.021)]:
            u = (z-pz)/h
            axis = px + slope*u + .010*np.sin(u*3)
            feather = (abs(x-axis)/w)**1.2 + abs(u)**1.6
            tint('sky', .52*ss(1.36, 1., feather)*ss(.02, -.09, y)*ss(-.2, -.6, u))
            tint('snow', .63*ss(1.06, .88, feather)*ss(.03, -.14, y))
        # 丸みの下で収束する腹の羽先。左右に折れる筋と淡い反射をずらす。
        for px, pz, slope in [(.049, .627, .56), (.103, .653, .35), (.179, .684, -.13)]:
            h = (z-pz)/.068
            axis = px + .014*h*h - .068*slope*h
            stroke = abs(x-axis) + .015*abs(h)
            tint('ice', .95*ss(.019, .012, stroke)*ss(.03, -.1, y))
            tint('sky', .78*ss(.011, .006, stroke)*ss(.03, -.1, y))
        tint('sky', .5*ss(.68, .57, z)*ss(.08, -.02, y)*ss(.01, .14, x))
        a = np.arctan2(x, y)
        for i, (base_z, count) in enumerate([(.952, 4), (.869, 5), (.795, 6), (.726, 6)]):
            wave = abs(np.cos(count*a - (z-base_z)*3.1 + 1.45*(i % 2)))
            edge = base_z + .046*(1-wave**.85) - .036*a
            tint('pool', back*.74*ss(.020, .003, abs(z-edge)))
            tint('foam', back*.81*ss(.021, .004, abs(z-edge-.014)))
            tint('aqua', back*.62*ss(.014, .004, abs(z-edge-.034))*ss(.92, .30, wave))
        for px, pz, r in [(.033, .925, .012), (.087, .898, .008), (.129, .959, .016)]:
            tint('snow', back*ss(r+.003, r-.003, np.hypot(x-px, z-pz)))
    elif part == 'legs':
        band = abs(np.sin((z-.448+.005*N[:, 1])*61))
        tint('brown', .72*ss(.32, .08, band)*ss(.426, .47, z))
        tint('tan', .46*ss(.17, .91, N[:, 2]) + .20*ss(.89, .29, abs(N[:, 0])))
        tint('brown', .64*ss(.527, .584, z))
    elif part == 'claws':
        tint('ink', .89*ss(.399, .351, z) + .28*ss(.12, -.55, N[:, 2]))
        tint('iris', .86*ss(.44, .95, N[:, 2])*ss(.38, .405, z))
        tint('bud', .76*ss(.28, .04, abs(N[:, 0]))*ss(-.3, .52, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'legs':
        return lambda q: (abs(np.sin(q[:, 2]*61))*.0014, np.ones(len(q)),
                          .40+.2*noise(q*46), np.full(len(q), .64))
    roughness = .39 if part in ('crest', 'beak', 'jaw', 'claws') else .69
    return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5),
                      np.full(len(q), roughness))
