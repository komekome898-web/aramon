"""ヒノトリ。正面は朱の風切羽、背面は金の覆羽、尾は三筋の炎。
胴・頭・脚は距離場で、翼・襟羽・尾は芯に沿う閉じた断面で形を作る。
"""
import numpy as np
from sculpt import Blade, Part, smoothstep as ss, spline

NAME = 'phoenix'
MOTION = 'bird'
EXTRA = {'glow': .69, 'dim': .36, 'bound': 2.15}     # 自分から光る強さ / 翼の先まで入る球の半径
PALETTE = {
    'skin': (255, 48, 0), 'deep': (160, 20, 0), 'gold': (255, 154, 4), 'pale': (255, 241, 57),
    'beak': (255, 177, 28), 'beakd': (214, 126, 24),
    'leg': (166, 110, 51), 'claw': (92, 42, 12), 'eye': (215, 231, 71),
    'black': (30, 10, 8), 'mouth': (120, 20, 20),
    'orange': (255, 90, 0), 'ember': (215, 27, 0), 'sun': (255, 205, 17),
    'coral': (255, 77, 20), 'apricot': (255, 142, 43), 'light': (255, 255, 153),
}
SHADE = (.85, .46, .25)

BONES = {
    'hips':   (None,    (0, .06, .72), (0, .02, .84)),
    'spine':  ('hips',  (0, .02, .84), (0, -.01, .96)),
    'chest':  ('spine', (0, -.01, .96), (0, -.03, 1.10)),
    'neck':   ('chest', (0, -.03, 1.057), (0, -.08, 1.195)),
    'head':   ('neck',  (0, -.104, 1.202), (0, -.322, 1.212)),
    'jaw':    ('head',  (0, -.249, 1.139), (0, -.404, 1.083)),
    'tail1':  ('hips',  (0, .20, .66), (0, .34, .48)),
    'tail2':  ('tail1', (0, .34, .48), (0, .46, .26)),
    'tail3':  ('tail2', (0, .46, .26), (0, .56, .02)),
    'thighL': ('hips',  (.115, -.018, .66), (.125, -.074, .54)),
    'shinL':  ('thighL', (.125, -.074, .54), (.13, -.081, .38)),
    'footL':  ('shinL', (.13, -.081, .38), (.135, -.200, .33)),
    'wingAL': ('chest', (.17, .06, 1.08), (.53, .12, 1.18)),
    'wingBL': ('wingAL', (.53, .12, 1.18), (.87, .17, 1.48)),
    'wing1L': ('wingBL', (.87, .17, 1.48), (1.53, .22, 1.72)),
}
BONE_R = {
    'hips': .18, 'spine': .18, 'chest': .18, 'neck': .12, 'head': .14, 'jaw': .04,
    'tail1': .10, 'tail2': .10, 'tail3': .10, 'thigh': .08, 'shin': .05, 'foot': .05,
    'wingA': .19, 'wingB': .19, 'wing1': .19,
}
TEXEL = {
    'head': 2.34, 'brow': 1.6, 'crest': 1.55, 'beak': 1.4, 'jaw': 1.4,
    'legs': .9, 'claws': 1.2, 'tail': 1.14, 'curl': .86,
    'flight': .86, 'cover': .95, 'mantle': .85,
}


def parts():
    # 胴の炎と額の火花は左右非対称。胴と頭は全面を焼き、羽は鏡写しで共有する。
    b = Part('body', voxel=.0065, tris=980, only=True)
    b.bones = ['hips', 'spine', 'chest', 'neck', 'tail1']
    b.ball((0, .015, .858), (.270, .234, .308))
    b.ball((0, -.018, 1.023), (.226, .210, .168), k=.060)
    b.ball((0, -.079, 1.12), (.161, .155, .148), k=.046)
    b.chain([(0, .115, .778, .146), (0, .212, .658, .109), (0, .298, .531, .072)], k=.044, n=3)
    b.cone((.116, .002, .722), (.122, -.028, .589), .105, .062, k=.032, mirror=True)
    for p, end, w, nor in [
        ((.112, -.146, .775), (.198, -.139, .55), .068, (.48, -.9, 0)),
        ((.146, -.070, .765), (.229, -.041, .593), .071, (.86, -.45, 0)),
        ((.101, -.095, .685), (.044, -.139, .538), .052, (.1, -1, 0)),
        ((.120, .051, .722), (.175, .127, .514), .068, (.52, .85, 0)),
        ((.205, -.040, .921), (.267, -.039, .760), .064, (1, -.15, 0)),
    ]:
        b.add(Blade(p, end, w, .004, .052, .005, nor), k=.026, mirror=True)
    return [b, *head(), *ruff(), *feet(), *wings(), *tail()]


def feet():
    # 二本の太い前指と短い後趾。爪と指先の骨の重みは共通にする。
    leg = Part('legs', voxel=.004, tris=540)
    claw = Part('claws', voxel=.0035, tris=328)
    leg.bones = claw.bones = ['thigh', 'shin', 'foot']
    leg.chain([(.119, -.051, .604, .049), (.123, -.071, .534, .043),
               (.125, -.074, .454, .032), (.126, -.081, .386, .035)],
              n=3, k=.009, mat='leg', mirror=True)
    heel = BONES['footL'][1][1]
    for dx, dy, z in [(-.050, -.099, .372), (.053, -.091, .374), (0, .046, .338)]:
        leg.chain([(.126, heel, .392, .034), (.126+dx*.56, heel+dy*.56, .39 if dy < 0 else .353, .032),
                   (.126+dx, heel+dy, z, .029)], n=3, k=.008, mat='leg', mirror=True)
        claw.chain([(.126+dx*.95, heel+dy*.91, z+.005, .027),
                    (.126+dx*1.22, heel+dy*1.21, z-.012, .022),
                    (.126+dx*1.52, heel+dy*1.40, z-(.065 if dy < 0 else .043), .002)],
                   n=3, k=.004, mat='claw', mirror=True)
    yield leg
    yield claw


def head():
    h = Part('head', voxel=.0032, tris=854, bone='head', only=True)
    h.ball((0, -.132, 1.205), (.165, .175, .174), k=.012)
    h.ball((0, -.105, 1.119), (.171, .160, .104), k=.030)
    # 後頭部からうなじへ流れる羽先。正面の目尻には重ねない。
    for a, b, w in [
        ((.079, -.043, 1.278), (.168, .047, 1.258), .045),
        ((.112, -.072, 1.221), (.224, .055, 1.151), .051),
        ((.104, -.040, 1.182), (.200, .118, 1.086), .056),
        ((.061, -.017, 1.170), (.132, .126, 1.040), .060),
    ]:
        h.add(Blade(a, b, w, .004, .043, .004, (.42, 1, .22)), k=.017, mirror=True)
    yield h
    for x, end, w in [
        (0, (0, .163, 1.036), .088),
        (.085, (.202, .175, 1.146), .052),
        (.103, (.187, .102, 1.208), .046),
    ]:
        yield Plume('nape', 76, ['head'], [
            (x*.5, -.073, 1.337, 0, 0), (x, .047, 1.206 + x*.59, w, .042),
            (*end, 0, 0)], (x*3., 1, .6), mid=(x == 0))
    yield Plume('collar', 120, ['neck', 'chest'], [
        (.002, .140, 1.096, 0, 0), (.078, .200, 1.087, .050, .048),
        (.171, .214, 1.106, .041, .035), (.327, .178, 1.139, 0, 0)], (.08, 1, .44))
    yield Plume('brow', 124, ['head'], [
        (.073, -.283, 1.202, 0, 0), (.099, -.260, 1.264, .018, .022),
        (.135, -.213, 1.298, .022, .021), (.156, -.163, 1.344, 0, 0)], (-.53, .85, 0))
    yield Plume('crest', 124, ['head'], [
        (0, -.254, 1.303, 0, 0), (0, -.215, 1.372, .029, .032),
        (0, -.151, 1.448, .017, .023), (0, -.120, 1.522, 0, 0)], mid=True, power=1.42)
    yield Plume('crest', 76, ['head'], [
        (0, -.117, 1.313, 0, 0), (0, -.047, 1.395, .015, .025),
        (0, .038, 1.474, 0, 0)], mid=True)
    # 上下のくちばしは角のある断面を合わせ、下だけが jaw で開く。
    yield Plume('beak', 188, ['head'], [
        (0, -.207, 1.143, 0, 0), (0, -.279, 1.142, .095, .086),
        (0, -.348, 1.125, .053, .052), (0, -.411, 1.088, 0, 0)],
        (0, 0, 1), mid=True, power=1.85)
    yield Plume('jaw', 120, ['jaw'], [
        (0, -.217, 1.13, 0, 0), (0, -.277, 1.136, .083, .026),
        (0, -.348, 1.117, .054, .033), (0, -.398, 1.086, 0, 0)],
        (0, 0, -1), mid=True, power=1.62)


def ruff():
    # 頬の短い跳ねと、胸を包む長い襟羽を別々の支点で動かす。
    for a, b, c, w, normal in [
        ((.045, -.205, 1.18), (.116, -.231, 1.124), (.229, -.160, 1.116), .040, (-.46, 1, .18)),
        ((.029, -.21, 1.15), (.118, -.231, 1.072), (.219, -.166, 1.037), .053, (-.42, 1, .11)),
        ((0, -.206, 1.151), (0, -.267, 1.040), (0, -.305, .929), .099, (0, 1, 0)),
    ]:
        yield Plume('cheek', 88, ['head'], [(*a, 0, 0), (*b, w, .041), (*c, 0, 0)],
                    normal, mid=a[0] == 0)
    for a, b, c, w, normal in [
        ((0, -.164, 1.09), (0, -.234, .921), (0, -.242, .758), .116, (0, 1, 0)),
        ((.057, -.147, 1.09), (.106, -.210, .933), (.101, -.207, .788), .087, (-.48, 1, 0)),
        ((.106, -.085, 1.09), (.172, -.164, .953), (.218, -.113, .837), .080, (-.8, .68, 0)),
        ((.132, -.048, 1.10), (.198, -.081, 1.005), (.275, -.035, .912), .068, (-1, .35, 0)),
    ]:
        yield Plume('bib', 88, ['chest', 'neck'], [(*a, 0, 0), (*b, w, .053), (*c, 0, 0)],
                    normal, mid=a[0] == 0)


class Plume(Part):
    """芯に沿って楕円断面を並べた、厚みのある羽。両端はそれぞれ一点に閉じる。
    各節は (x, y, z, 半幅, 半厚)。軸に沿った位置と縁からの距離を羽の彩色にも使う。
    """
    def __init__(self, name, tris, bones, path, normal=(0, 1, 0), *, mid=False, power=1.):
        super().__init__(name, voxel=.001, tris=tris)
        self.bones = bones
        self.path, self.normal, self.mid, self.power = path, normal, mid, power

    def mesh(self, half=False):
        # 細い尾のカールは急な曲がりが多い。断面を小さく刻みすぎず稜線を保つ。
        steps, sides = {'curl': (5, 16), 'flight': (6, 20), 'cover': (12, 32),
                        'mantle': (8, 24)}.get(self.name, (9, 32))
        line = spline(self.path, steps)
        xyz = line[:, :3]
        tangent = np.gradient(xyz, axis=0)
        tangent /= np.linalg.norm(tangent, axis=1, keepdims=True)
        width = np.cross(tangent, self.normal)
        width /= np.linalg.norm(width, axis=1, keepdims=True)
        normal = np.cross(width, tangent)
        if self.mid and half:
            a = np.linspace(-np.pi / 2, np.pi / 2, 17)
            if width[0, 0] < 0:
                a += np.pi
        else:
            a = np.linspace(0, 2*np.pi, sides, endpoint=False)

        def profile(x):
            return np.sign(x) * np.abs(x) ** self.power

        u, v = profile(np.cos(a)), profile(np.sin(a))
        if self.name in ('beak', 'jaw'):
            v = np.maximum(v, v*.13)
        ring = (xyz[:, None, :] + (width * line[:, 3:4])[:, None, :] * u[None, :, None]
                + (normal * line[:, 4:5])[:, None, :] * v[None, :, None])
        points = np.vstack((xyz[0], ring[1:-1].reshape(-1, 3), xyz[-1]))
        if self.mid and half:
            points[:, 0] = np.maximum(0., points[:, 0])
        # 接線と断面が作る外向きの面。中央の羽は正中線を境に半分だけ作る。
        ix = np.arange(1, len(points) - 1).reshape(len(line) - 2, len(a))
        if not (self.mid and half):
            ix = np.c_[ix, ix[:, 0]]
        i, j = ix[:-1, :-1].ravel(), ix[1:, :-1].ravel()
        k, l = ix[1:, 1:].ravel(), ix[:-1, 1:].ravel()
        caps = np.zeros(ix.shape[1] - 1, int)
        tris = np.vstack((np.c_[i, j, k], np.c_[i, k, l],
                          np.c_[caps, ix[0, :-1], ix[0, 1:]],
                          np.c_[ix[-1, :-1], caps + len(points) - 1, ix[-1, 1:]]))
        t = np.linspace(0, 1, len(line))
        # 縦位置と断面内の座標を、焼き込み用の頂点と同じ順に保持する。
        self.coords = np.c_[np.r_[0, np.repeat(t[1:-1], len(a)), 1],
                        np.r_[0, np.tile(u, len(line)-2), 0],
                        np.r_[0, np.tile(v, len(line)-2), 0]]
        return points, tris

    def material_weights(self, P, names):
        t, u, v = self.coords.T
        w = np.zeros((len(P), len(names)))

        def wash(key, amount):
            a = np.clip(amount, 0, 1)
            w[:] *= 1 - np.asarray(a)[..., None]
            w[:, names.index(key)] += a

        wash('skin', 1)
        back = ss(-.18, .18, v)
        if self.name == 'flight':
            # 表は朱、裏は山吹。羽軸に沿った菱形の明部と、重なる側の赤い縁。
            wash('ember', .76*ss(.56, .12, t) + .32*ss(-.4, -.97, u))
            fleck = abs(u - .33) + abs(t - .52)*2.43
            wash('orange', .85*ss(.59, .48, fleck))
            wash('gold', .96*ss(.36, .28, fleck))
            wash('sun', ss(.32, .15, fleck)*ss(.72, 1.23, P[:, 0]))
            wash('gold', .62*ss(.88, .74, t)*ss(.35, .62, t)*ss(.57, .8, u))
            wash('deep', .68*ss(.84, .97, abs(u)))
            wash('ember', .65*ss(.04, -.14, u)*ss(.82, .62, t))
            wash('skin', .9*ss(.69, .86, t))
            # 背面は根元が橙色。小羽の下から長い金の羽枝が出る。
            wash('gold', back)
            wash('coral', back*(.79*ss(.58, .17, t) + .6*ss(.66, .98, abs(u))))
            wash('sun', back*ss(.27, .65, t))
            wash('pale', back*ss(.88, .15, abs(u + .12))*ss(.28, .72, t))
            wash('light', back*ss(.71, .94, t))
            wash('gold', back*.57*ss(.25, .07, abs(u + .19 + .3*(t-.42))))
            wash('light', back*.81*ss(.25, .05, abs(u-.39))*ss(.4, .71, t))
            wash('orange', back*.86*ss(.76, .98, abs(u)))
            wash('pale', back*ss(.17, .07, abs(u-.21))*ss(.17, .52, t))
        elif self.name == 'cover':
            hot = ss(.18, .8, P[:, 0])
            wash('orange', .33*ss(.16, .6, t) + .65*hot)
            wash('ember', .78*ss(-.27, -.69, u))
            wash('deep', ss(-.66, -.96, u))
            # 沿って伸びる三角形の照り返し。羽弁ごとに先で細くなる。
            blade = abs(u - .36 + .77*(t-.6)) + abs(t-.77)*.83
            wash('gold', hot*ss(.48, .39, blade))
            wash('sun', hot*ss(.36, .28, blade))
            wash('pale', hot*ss(.32, .21, blade) + hot*ss(.76, .95, u))
            wash('sun', hot*ss(.86, .97, t))
            wash('light', hot*ss(.24, .14, blade))
        elif self.name == 'mantle':
            wash('coral', .63)
            wash('apricot', ss(.34, .84, t) + .31*u)
            wash('gold', ss(.72, .87, t))
            wash('pale', .95*ss(.83, .97, t) + .59*ss(-.56, -.92, u))
            wash('ember', .74*ss(.73, .98, u))
            wash('sun', .62*ss(.15, .02, abs(u - .4 + .45*t))*ss(.35, .6, t))
            wash('gold', .42*ss(.61, .29, abs(u))*ss(.64, .87, t))
            glint = np.hypot((t-.53)*2.8, u-.22)
            wash('pale', .70*ss(.21, .11, glint)*ss(.34, .65, P[:, 0]))
        elif self.name == 'collar':
            wash('coral', ss(-.4, .16, u))
            wash('ember', .7*ss(-.08, -.75, u))
            wash('gold', ss(.08, .51, u) + .46*ss(.6, .87, t))
            wash('light', ss(.41, .79, u)*ss(.88, .40, t))
        elif self.name == 'nape':
            wash('apricot', .93)
            wash('coral', ss(.3, .85, abs(u)))
            wash('sun', ss(.63, .39, t) + .8*ss(.75, .96, t))
            wash('light', ss(.80, .93, t)*ss(.47, .19, abs(u)))
        elif self.name == 'crest':
            wash('orange', 1)
            wash('gold', ss(.32, .68, t) + .61*abs(u))
            wash('ember', .72*ss(.41, .21, t)*ss(.50, .13, abs(u)))
            wash('light', ss(.43, .76, t) + .63*ss(.57, .92, abs(u)))
        elif self.name == 'tail':
            # 各筋のくびれに沿って内側は白熱し、外縁は赤く沈む。
            z = P[:, 2]
            wash('orange', 1)
            wave = np.abs(u + .23*np.sin(z*22. + .4))
            wash('gold', ss(.32, .51, z) + .72*ss(.71, .52, wave))
            wash('sun', ss(.31, .43, z)*ss(.84, .58, wave))
            wash('pale', ss(.35, .52, z)*ss(.66, .39, wave))
            wash('light', ss(.435, .563, z)*ss(.47, .17, wave))
            wash('coral', back*ss(.6, .38, z))
            wash('apricot', back*ss(.32, .21, z) + .33*back*ss(.36, .13, wave))
            wash('orange', .71*ss(.78, .99, abs(u)))
            spark = abs(u)*.088 + abs(z-.236)
            wash('pale', ss(.060, .050, spark) + ss(.106, .073, z))
            wash('light', ss(.045, .033, spark))
        elif self.name == 'blaze':
            wash('ember', .6 + .4*ss(.23, .84, abs(u)))
            wash('coral', ss(.73, .03, t))
            wash('apricot', ss(.88, .49, abs(u)) * ss(.21, .42, t))
            tongues = t + .15*np.sin(9*u + 7*t) + .20*abs(u)
            wash('orange', ss(.97, .75, tongues))
            wash('sun', ss(.75, .65, tongues))
            wash('light', ss(.61, .51, tongues))
            wash('gold', .75*ss(.41, .24, abs(u+.19*np.sin(t*11)))*ss(.58, .83, t))
            wash('coral', .62*ss(.72, .92, t))
            wash('gold', ss(.79, .92, t))
        elif self.name in ('curl', 'flare'):
            wash('orange', 1)
            wash('gold', .73*ss(.98, .49, abs(u)) + .28*ss(.78, .12, t))
            wash('sun', .76*ss(.48, .21, abs(u))*ss(.88, .31, t))
            if self.name == 'flare':
                wash('pale', ss(.72, .47, t)*ss(.92, .48, abs(u)))
                wash('orange', .79*ss(.69, 1., t))
        elif self.name == 'brow':
            wash('ember', ss(.4, -.6, u))
            wash('deep', ss(-.32, -.89, u))
            wash('orange', .6*ss(.28, .6, u))
        elif self.name in ('bib', 'cheek'):
            wash('ember', .68*ss(.12, .98, abs(u)))
            wash('deep', .72*ss(.73, .97, abs(u)) + .48*ss(.81, .98, t))
            wash('orange', (.21 if self.name == 'bib' else .63)*ss(.93, .42, abs(u)))
            wash('ember', .44*ss(.06, .18, abs(u)-t*.43)*ss(.63, .88, t))
            wash('orange', .82*ss(.51, .79, t)*ss(.44, .18, abs(u)))
            streak = abs(abs(u) - .31 + .30*(t-.56))
            if self.name == 'cheek':
                wash('gold', ss(.19, .10, streak)*ss(.32, .68, t)*ss(1.04, 1.13, P[:, 2]))
            else:
                wash('orange', .81*ss(.15, .045, streak)*ss(.23, .61, t))
        elif self.name == 'beak':
            wash('beak', 1.)
            wash('sun', .62 * ss(.02, .55, abs(u)))
            wash('pale', .95*ss(.81, .23, abs(u)) + .8*ss(.86, .96, abs(u)))
            wash('beakd', .5*ss(.44, .68, t)*ss(.52, .79, abs(u)))
            wash('light', .96*ss(.101, .022, abs(u)) + .83*ss(.34, .1, t))
            wash('gold', .72*ss(.014, .002, abs(u))*ss(.31, .73, t))
            wash('beakd', ss(.15, .0, v))
            wash('mouth', ss(.03, -.05, v))
        elif self.name == 'jaw':
            wash('beakd', 1.)
            wash('gold', .7*ss(0, .7, t))
            wash('mouth', ss(.29, .02, v))
        elif self.name == 'leading':
            wash('orange', ss(.1, .54, t) * ss(-.6, .4, u))
            wash('deep', ss(-.37, -.9, u))
            wash('gold', ss(.55, .76, u))
            wash('pale', ss(.62, .82, u) * ss(.04, .53, t))
            wash('light', ss(.78, .95, u)*ss(.23, .66, t))
            wash('coral', .96 * back * ss(.91, .43, u))
        return w


def wings():
    """前縁、風切羽、表と裏の覆羽。隣り合う羽は共通の3本の骨でしなる。"""
    bones = ['wingA', 'wingB', 'wing1']
    yield Plume('leading', 300, bones, [
        (.074, .052, 1.08, 0, 0), (.20, .063, 1.079, .086, .094),
        (.36, .076, 1.104, .086, .090), (.53, .085, 1.181, .095, .076),
        (.709, .089, 1.318, .084, .064), (.888, .115, 1.518, .076, .064),
        (1.079, .148, 1.634, .054, .044), (1.244, .174, 1.735, 0, 0)])

    # 付け根、最も膨らむ節、先端、幅。外側ほど長く、後縁は後ろへ反る。
    primaries = [
        ((.142, .06, 1.12), (.196, .163, .994), (.235, .285, .911), .085),
        ((.177, .07, 1.116), (.268, .185, .976), (.350, .307, .911), .094),
        ((.230, .08, 1.110), (.369, .212, .993), (.465, .332, .925), .102),
        ((.279, .09, 1.127), (.458, .239, 1.018), (.612, .357, .958), .102),
        ((.364, .10, 1.149), (.582, .241, 1.071), (.774, .368, 1.059), .094),
        ((.450, .11, 1.195), (.704, .258, 1.133), (.949, .365, 1.137), .102),
        ((.552, .115, 1.251), (.851, .247, 1.226), (1.157, .355, 1.231), .108),
        ((.673, .123, 1.351), (1.072, .239, 1.397), (1.483, .302, 1.524), .135),
        ((.791, .13, 1.474), (1.297, .210, 1.639), (1.722, .246, 1.806), .121),
    ]
    for i, (start, mid, end, w) in enumerate(primaries):
        p = .43*np.array(mid) + .57*np.array(end)
        p[2] -= .021 if i > 4 else .011
        root = .55*np.array(mid) + .45*np.array(start)
        root[1] -= .013
        # 翼端に向かって先をとがらせる。根元側は厚みを残して隣の羽に潜らせる。
        thick = .033 + .011*ss(4, 8, i)
        tris = 112 if i < 5 else (160 if i < 7 else 212)
        yield Plume('flight', tris, bones, [
            (*start, 0, 0), (*root, w*.73, thick*.76), (*mid, w, thick),
            (*p, w*(.56 if i < 7 else .63), thick*.5), (*end, 0, 0)])

    for start, mid, end, w in [
        ((.118, .04, 1.080), (.273, -.018, 1.055), (.488, .021, 1.117), .072),
        ((.316, .034, 1.096), (.483, .005, 1.128), (.704, .048, 1.229), .075),
        ((.510, .065, 1.174), (.682, .039, 1.247), (.944, .097, 1.375), .087),
        ((.631, .074, 1.315), (.840, .049, 1.397), (1.116, .105, 1.542), .091),
        ((.741, .104, 1.433), (.984, .076, 1.557), (1.287, .157, 1.783), .096),
    ]:
        yield Plume('cover', 116, bones, [(*start, 0, 0), (*mid, w, .043), (*end, 0, 0)])

    for start, mid, end, w in primaries[1:]:
        a = np.array(start)
        b = .75*np.array(mid) + .25*np.array(end)
        b[1] += .047
        c = .56*a + .44*b
        c[1] += .052
        yield Plume('mantle', 80, bones, [(*a, 0, 0), (*c, w*.87, .049), (*b, 0, 0)])


def tail():
    # 尾の三筋は根元で合流し、末端では二股に分かれ、中央に雫を残す。
    bones = ['tail1', 'tail2', 'tail3']
    yield Plume('tail', 236, bones, [
        (0, .161, .805, 0, 0), (0, .287, .598, .164, .116),
        (0, .385, .445, .178, .129), (0, .439, .321, .139, .107),
        (0, .466, .265, .072, .067), (0, .481, .209, .115, .061),
        (0, .511, .122, .036, .034), (0, .535, .070, .021, .024),
        (0, .551, .016, 0, 0)], mid=True, power=1.45)
    yield Plume('tail', 376, bones, [
        (.058, .168, .722, 0, 0), (.141, .224, .548, .116, .105),
        (.222, .302, .439, .110, .110), (.280, .382, .345, .118, .079),
        (.306, .403, .293, .089, .074), (.339, .433, .224, .122, .060),
        (.340, .470, .141, .050, .043), (.344, .494, .081, .022, .021),
        (.344, .510, .028, 0, 0)], power=1.55)
    # 外へひるがえる炎
    yield Plume('flare', 132, bones, [
        (.110, .235, .566, 0, 0), (.229, .266, .410, .079, .061),
        (.361, .288, .396, .036, .038), (.463, .318, .372, 0, 0)])
    # 尾の背面に折り返す炎。翼の根元から連続するよう、付け根は胴に埋める。
    yield Plume('blaze', 128, bones, [
        (0, .171, .848, 0, 0), (0, .320, .671, .158, .099),
        (0, .439, .505, .138, .108), (0, .565, .302, 0, 0)], mid=True)
    yield Plume('blaze', 192, bones, [
        (.120, .220, .673, 0, 0), (.193, .342, .484, .114, .082),
        (.213, .442, .342, .121, .066), (.312, .498, .226, 0, 0)])
    for x, sign, y, z in [(0, 1, .486, 0), (.339, -1, .439, .012), (.339, 1, .439, .012)]:
        def stream(dx, dy, dz, r):
            return (x + sign*dx, y + dy, z + dz, r, .85*r)
        yield Plume('curl', 112, bones, [
            stream(.022, 0, .242, 0), stream(.073, .003, .177, .029),
            stream(.045, .020, .126, .018), stream(.086, .040, .042, .017),
            stream(.045, .056, .002, .013), stream(.062, .064, -.021, .009),
            stream(.0, .078, -.069, 0)])


def sheets():
    # 横からも厚みが見えるように全て parts() で作る。
    return []


def orbit(P):
    """球面上で目の角度を決める。内側が鋭く、上まぶたは外側に向かって反る。"""
    x, y, z = P.T
    t = (np.arctan2(abs(x), -(y + .132)) - .465) / .657
    k = np.clip(t, 0, 1)
    upper = 1.184 + .075 * (1 - (1-k)**2.75)
    lower = 1.184 + .025 * k**2.1
    border = np.minimum(np.minimum(upper - z, z - lower), .117*(1-t) + (z-1.222)*.12)
    return t, upper, np.minimum(border, t*.135)


def displace(part, P, N):
    if part == 'head':
        _, _, d = orbit(P)
        return .010*ss(.000, .026, d) - .004*ss(.010, .002, abs(d))
    return np.zeros(len(P))


def mix(a, b, t):
    return a + (b-a) * np.clip(t, 0, 1)[:, None]


def flame(x, z, dx, base, top, width, bend):
    """火の筋。根元を丸くして先を流し、立体の表面に沿わせる。"""
    h = np.clip((z - base) / (top - base), 0, 1)
    axis = dx + bend*(h*h - .48*np.sin(h*np.pi))
    r = width * np.maximum(0, np.sin(np.pi*h**.63))**.85
    return ss(.002, -.003, abs(x-axis)-r) * ss(.0, .03, h) * ss(1, .98, h)


def paint(part, P, N, C, noise):
    if part not in ('head', 'body', 'legs', 'claws'):
        return C
    col = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    x, y, z = abs(P[:, 0]), P[:, 1], P[:, 2]
    if part == 'head':
        t, upper, d = orbit(P)
        C = mix(C, col['orange'], .53 + .45*ss(1.10, 1.35, z))
        C = mix(C, col['apricot'], ss(-.118, .05, y))
        C = mix(C, col['gold'], ss(-.05, .12, y) * ss(-.4, .7, N[:, 2]))
        C = mix(C, col['sun'], ss(.10, .63, N[:, 2])*ss(-.145, .015, y))
        # 額の小さな火花。目は明るい黄緑を残し、影は上まぶたへ集める。
        glint = np.maximum(flame(P[:, 0], z, .037, 1.278, 1.341, .011, -.012),
                           flame(P[:, 0], z, .071, 1.266, 1.316, .010, .010))
        # 額と嘴の間にひときわ明るい山形がのぞく。
        bridge = ss(1.238, 1.231, z + 1.29*x)
        C = mix(C, col['pale'], bridge*ss(1.17, 1.19, z)*ss(-.21, -.288, y))
        C = mix(C, col['sun'], glint * ss(-.15, -.24, y))
        C = mix(C, col['ember'], .88 * ss(-.036, -.008, d))
        lash = ss(-.007, -.002, d + .006*ss(-.017, .0, z-upper))
        C = mix(C, col['black'], lash)
        iris = mix(np.array([.46, .51, .056]), col['eye'], ss(.0, .043, upper-z) + .17)
        iris = mix(iris, np.array([.39, .48, .024]), .36*ss(.18, .06, abs(t-.58)))
        iris = mix(iris, col['pale'], .58*ss(.19, .01, abs(t-.33)))
        iris = mix(iris, col['light'], .81*ss(.065, .017, abs(t-.75))*ss(1.19, 1.225, z))
        C = mix(C, iris, ss(.000, .004, d))
    elif part == 'body':
        back = ss(-.024, .165, y)
        C = mix(C, col['ember'], .67 * ss(-.2, -.75, N[:, 2]) + .61*ss(.72, .93, z))
        C = mix(C, col['orange'], .28 * ss(.23, -.14, y)*ss(.953, .57, z))
        C = mix(C, col['apricot'], .86 * back)
        # 背に回る襟の下の金縁。
        ridge = 1.035 - x*.24 + .013*np.sin(29*x)
        C = mix(C, col['coral'], back*.7*ss(1.012, 1.071, z))
        C = mix(C, col['sun'], back*ss(.019, .008, abs(z - ridge))*ss(.195, .066, x))
        C = mix(C, col['sun'], .7 * back * ss(.29, .86, N[:, 2]))
        # 火の筋は腹と背で大きさを変える。胸羽から腹に落ちる影は深い朱色。
        sx = P[:, 0]
        C = mix(C, col['deep'], .59*ss(.722, .824, z)*ss(-.04, -.18, y))
        fire = np.maximum.reduce([
            flame(sx, z, .044, .555, .802, .059, .012),
            flame(sx, z, -.016, .560, .712, .045, -.082),
            flame(sx, z, .106, .58, .723, .040, .038),
            flame(sx, z, -.166, .603, .675, .013, -.006),
            flame(sx, z, .137, .722, .816, .014, .015),
        ])
        core = flame(sx, z, .033, .560, .739, .039, .016)
        core += flame(sx, z, -.024, .571, .678, .030, -.052)
        C = mix(C, col['gold'], fire*ss(.04, -.03, y))
        C = mix(C, col['sun'], (core + fire*ss(.7, .59, z)) * ss(.02, -.06, y))
        C = mix(C, col['pale'], core*ss(.72, .58, z)*ss(.04, -.05, y))
        C = mix(C, col['coral'], back*ss(.91, .68, z))
        C = mix(C, col['gold'], back*ss(.013, .003, abs(z - ridge))*ss(.174, .075, x))
        flicker = np.maximum.reduce([
            flame(sx, z, -.047, .482, .942, .093, .077),
            flame(sx, z, .091, .508, .813, .087, .046),
            flame(sx, z, -.142, .502, .811, .053, .022)])
        C = mix(C, col['gold'], back*(flicker + ss(.76, .56, z)))
        C = mix(C, col['light'], back*(flicker*ss(.905, .797, z) + ss(.70, .57, z)))
        # 背中と翼の内側で火の粉が映り込む小さな光。
        for px, pz, r in [(.096, .929, .011), (-.111, .887, .016),
                          (.158, .852, .008), (.022, .948, .008)]:
            C = mix(C, col['pale'], back*ss(r+.004, r-.003, np.hypot(sx-px, z-pz)))
    elif part == 'legs':
        band = abs(np.sin((z - .442 + .008*N[:, 1]) * 67))
        C = mix(C, np.array([.30, .137, .020]), .78*ss(.34, .07, band)*ss(.38, .42, z))
        C = mix(C, col['gold'], .21 * ss(.94, .82, abs(N[:, 0])) * ss(.12, .7, N[:, 2]))
        C = C * (.92 + .16*noise(P * [45, 45, 30]))[:, None]
    elif part == 'claws':
        C = mix(C, col['leg'], .54 * ss(.22, .94, N[:, 2]))
        C = mix(C, col['black'], .65*ss(.359, .306, z) + .26*ss(.1, -.7, N[:, 2]))
    return C


def detail(part, HP, HN, Scales, noise):
    if part == 'legs':
        return lambda q: (abs(np.sin(q[:, 2] * 92))*.0017, .7+.3*abs(np.sin(q[:, 2]*92)),
                          noise(q*40), np.full(len(q), .6))
    rough = .36 if part in ('beak', 'jaw', 'claws') else .69
    return lambda q: (np.zeros(len(q)), np.ones(len(q)), np.full(len(q), .5), np.full(len(q), rough))
