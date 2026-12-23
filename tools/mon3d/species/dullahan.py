"""デュラハン。白銀の板金と金の縁取り、黒い面頬の奥に顔のない騎士。"""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from sculpt import Part, smoothstep as ss

NAME = 'dullahan'
MOTION = 'knight'
PALETTE = {
    'skin': (212, 225, 255), 'shade': (141, 158, 213), 'steel': (247, 251, 255),
    'gold': (255, 182, 43), 'goldd': (167, 94, 19), 'light': (255, 229, 96),
    'navy': (30, 36, 58), 'black': (44, 50, 71), 'red': (235, 17, 10),
}
SHADE = (.62, .69, .89)
EXTRA = {'glow': .28, 'dim': .94}

# 正面絵の配置（画面右に剣）に合わせて左右の支点を置く。
# 剣の振りは knight 共通の toolR。腕と脚は同じ側の組で振る。
BONES = {
    'hips': (None, (0, .02, .86), (0, .02, .98)),
    'spine': ('hips', (0, .02, .98), (0, .02, 1.10)),
    'chest': ('spine', (0, .02, 1.10), (0, .02, 1.42)),
    'neck': ('chest', (0, .02, 1.44), (0, 0, 1.50)),
    'head': ('neck', (0, 0, 1.50), (0, -.02, 1.88)),
    'crest1': ('head', (0, .02, 1.87), (0, .02, 1.99)),
    'crest2': ('crest1', (0, .02, 1.99), (0, .02, 2.135)),
    'thighL': ('hips', (-.14, .02, .84), (-.15, -.02, .53)),
    'shinL': ('thighL', (-.15, -.02, .53), (-.173, .03, .12)),
    'footL': ('shinL', (-.173, .03, .12), (-.177, -.16, .04)),
    'clavL': ('chest', (-.18, .02, 1.36), (-.34, .02, 1.36)),
    'armL': ('clavL', (-.36, .02, 1.33), (-.392, .045, 1.03)),
    'foreL': ('armL', (-.392, .045, 1.03), (-.434, -.01, .72)),
    'handL': ('foreL', (-.434, -.01, .72), (-.45, -.043, .62)),
    'toolL': ('handL', (-.447, -.044, .671), (-.79, -.67, .383)),
}
BONE_R = {'hips': .18, 'spine': .15, 'chest': .23, 'neck': .11, 'head': .2,
          'crest1': .1, 'crest2': .1, 'thigh': .12, 'shin': .12, 'foot': .12,
          'clav': .15, 'arm': .11, 'fore': .105, 'hand': .1, 'tool': .1}
TEXEL = {'joints': .52, 'helmet': 1.52, 'visor': 1.72, 'chest': 1.18,
         'plume': .92, 'shield': 1.34, 'blade': 1.5, 'grip': 1.47, 'badge': 1.15,
         'mantle': 1.36, 'plate1': 1.24, 'plate2': 1.24, 'plate3': 1.24, 'clasp': 1.4, 'headband': 1.48}


def unit(v):
    return np.asarray(v) / np.linalg.norm(v)


def tessellate(g, step, cap_steps=None, round_back=False, half=False):
    """各断面の周の長さに合わせて分割する。先細りの端でも極細の面を作らない。"""
    n = np.ceil(np.linalg.norm(np.diff(g, axis=0), axis=2).max(1)/step).astype(int).clip(1)
    if cap_steps is not None:
        n[0] = min(n[0], cap_steps)
    i = np.repeat(np.arange(len(n)), n)
    v = ((np.arange(len(i)) - (np.cumsum(n)-n)[i]) / n[i])[:, None, None]
    controls = g[1:-1]
    g = np.concatenate([g[i] + (g[i+1] - g[i])*v, g[-1:]])
    if round_back:
        # 背の大きな曲面は板ごとに補間。端の折り返しや別の板をまたがない。
        inside = (i > 0) & (i < len(n)-1)
        knots = np.r_[0, np.cumsum(n[1:-1])]
        curve = PchipInterpolator(knots, controls, axis=0)
        rows = np.nonzero(inside)[0]
        smooth = g.copy()
        smooth[rows] = curve(rows-n[0])
        if half:
            smooth[:, (0,-1), 0] = 0
            smooth = np.concatenate([smooth, smooth[:, -2::-1]*[-1,1,1]], axis=1)
        smooth[:, -1] = smooth[:, 0]
        circle = CubicSpline(np.arange(smooth.shape[1]), smooth, axis=1, bc_type='periodic')
    a = g[:, :-1].reshape(-1, 3)
    d = (g[:, 1:] - g[:, :-1]).reshape(-1, 3)
    counts = np.ceil(np.linalg.norm(d, axis=1)/step).astype(int).clip(1)
    # 隣り合う断面を、各辺の中点が通る順に三角形でつなぐ。
    begin = np.cumsum(counts+1) - counts - 1
    edges = np.repeat(np.arange(len(counts)), counts+1)
    k = np.arange(len(edges))-begin[edges]
    u = (k/counts[edges])[:, None]
    pts = a[edges] + d[edges]*u
    if round_back:
        row, col = np.divmod(edges, g.shape[1]-1)
        b3, b2, b1, b0 = circle.c[:, col, row]
        rounded = ((b3*u+b2)*u+b1)*u+b0
        pts += ss(-.005, .062, pts[:,1])[:,None]*(rounded-pts)
    pts, weld = np.unique(pts.round(7), axis=0, return_inverse=True)
    stride = g.shape[1]-1
    def strip(offset):
        r = (k < counts[edges]) & (edges+offset>=0) & (edges+offset<len(counts))
        base = np.nonzero(r)[0]
        other = edges[r] + offset
        t = (k[r]+.5)/counts[edges[r]]
        end = begin[other] + np.floor(t*counts[other] + .5 + np.sign(offset)*1e-7).astype(int)
        return np.c_[base, base+1, end]
    faces = weld.ravel()[np.vstack([strip(stride), strip(-stride)[:, ::-1]])]
    faces = faces[np.all(faces != np.roll(faces, 1, axis=1), axis=1)]
    if (pts[faces[:, 0]] * np.cross(pts[faces[:, 1]], pts[faces[:, 2]])).sum() < 0:
        faces = faces[:, ::-1]
    return pts, faces


class Armour(Part):
    """稜線を指定できる板金。輪切りをつなぎ、両端もふさいで厚みを持たせる。"""
    def __init__(self, name, bone, tris, only=False, step=.0055):
        # 格子は直接作るため、voxel はビルダーが正中線をそろえる許容幅だけに使う。
        super().__init__(name, voxel=.00002, tris=tris, bone=bone, only=only)
        self.pieces = []
        self.step = step

    def loft(self, rings, mat='skin', half=False, round_back=False):
        g = np.asarray(rings, float)
        # 正中線から始まる半身は両端を正中線上で閉じる。
        cap = (g[[0, -1], 0] + g[[0, -1], -1]) / 2 if half else g[[0, -1]].mean(1)
        g = np.concatenate([np.broadcast_to(cap[0], g[:1].shape), g,
                            np.broadcast_to(cap[1], g[-1:].shape)])
        if not half:
            g = np.concatenate([g, g[:, :1]], axis=1)
        # 兜の内側の平らな底には、額の稜を焼くための細分が不要。
        v, t = tessellate(g, self.step, 3 if self.name == 'helmet' else None,
                          round_back=round_back, half=half)
        self.pieces.append((v, t, mat))
        return self

    def from_spine(self, profiles, mat='skin'):
        """正中線から外へ向けて閉じた断面を並べ、外側の端をふさぐ。"""
        g = np.asarray(profiles)
        g = np.concatenate((g,g[:,:1]),axis=1)
        cap = np.broadcast_to(g[-1,:-1].mean(0),g[-1:].shape)
        v,t = tessellate(np.concatenate((g,cap)),self.step)
        self.pieces.append((v,t,mat))

    def oval(self, rows, mat='skin', *, half=False, n=24, power=1., shape=None):
        """(高さ, 横半径, 奥行半径, 中心x, 中心y)。power を下げると角が立つ。"""
        a = np.linspace(0, np.pi, n//2 + 1) if half else np.arange(n) * (2*np.pi/n)
        def curve(u):
            return np.sign(u) * abs(u)**power
        rings = []
        for i, (z, w, d, x, y) in enumerate(rows):
            ring = np.c_[x + w*curve(np.sin(a)), y - d*curve(np.cos(a)), a*0 + z]
            if shape:
                ring = shape(ring, a, i)
            rings.append(ring)
        return self.loft(rings, mat, half, round_back=self.name != 'plume')

    def ridge(self, rows, mat='gold', half=False):
        """小札の断面。左右の端と中央の峰の位置をそれぞれ決める。"""
        rings = []
        for z, x, y, w, d in rows:
            if half:
                q = [(0, -1), (.78, -.45), (1, -.14), (1, .52), (0, .62)]
            else:
                q = [(-1, .5), (-1, -.15), (0, -1), (1, -.15), (1, .5), (0, .82)]
            rings.append([(x + w*u, y + d*v, z) for u, v in q])
        return self.loft(rings, mat, half)

    def mesh(self, half=False):
        vs, ts, self.materials = [], [], []
        off = 0
        for v, t, mat in self.pieces:
            vs.append(v)
            ts.append(t + off)
            self.materials.append((mat, len(v)))
            off += len(v)
        return np.vstack(vs), np.vstack(ts)

    def material_weights(self, P, names):
        # 各板の色を高密度の網に直接振り分ける。
        return np.eye(len(names))[np.repeat([names.index(m) for m, n in self.materials],
                                            [n for m, n in self.materials])]


def helmet():
    h = Armour('helmet', 'head', 840, step=.0064)
    # 暗い内兜。顎を覆う白銀の帯と後頭部は面頬の奥へ回り込む。
    h.oval([(1.442, .138, .15, 0, .004), (1.466, .168, .172, 0, .002),
            (1.52, .186, .185, 0, .003), (1.65, .195, .188, 0, .009),
            (1.754, .178, .179, 0, .014), (1.824, .132, .142, 0, .014),
            (1.864, .071, .086, 0, .015), (1.878, .018, .05, 0, .017)], half=True)
    h.oval([(1.438, .131, .151, 0, -.016), (1.459, .157, .176, 0, -.014),
            (1.521, .179, .19, 0, -.012), (1.531, .175, .186, 0, -.012)], half=True)
    # 額の中央を尖らせ、左右の眼窩に沿って庇の下辺を跳ね上げる。
    def brow(r, a, i):
        x, y, z = r.T
        f = np.maximum(0, np.cos(a))
        z += (.021*np.sin(np.minimum(a*3.95, np.pi)) + .04*ss(.78,1.45,a) - .004*f**6) * [1, 1, .5, .1, 0, 0, 0][i]
        y -= (.005*f**6 + .025*f**20 + .01*f) * [.65, .86, 1, 1, .62, .35, .1][i]
        return r
    h.oval([(1.65, .192, .208, 0, -.006), (1.664, .202, .214, 0, -.005),
            (1.725, .202, .2, 0, -.005), (1.788, .172, .173, 0, .002),
            (1.847, .122, .127, 0, .008), (1.871, .066, .084, 0, .01),
            (1.888, .014, .047, 0, .01)], 'gold', half=True, n=40, shape=brow)
    h.oval([(1.514, .007, .032, .19, .022), (1.559, .029, .068, .196, .017),
            (1.632, .039, .093, .193, .012), (1.702, .029, .077, .182, .018),
            (1.762, .009, .037, .165, .02)], 'gold', n=14)

    m = Armour('visor', 'head', 696, step=.0043)
    # 銀の頬当て、金の折り返し。目尻から顎へ側面を巻く。
    m.loft([
        [(.09,-.167,1.45), (.13,-.137,1.448), (.151,-.094,1.458), (.123,-.065,1.47), (.074,-.15,1.45)],
        [(.072,-.204,1.521), (.14,-.169,1.513), (.174,-.092,1.522), (.137,-.06,1.52), (.07,-.145,1.52)],
        [(.06,-.207,1.559), (.133,-.178,1.57), (.173,-.095,1.575), (.137,-.06,1.57), (.055,-.14,1.553)],
        [(.096,-.198,1.585), (.138,-.179,1.626), (.174,-.11,1.666), (.157,-.06,1.665), (.085,-.135,1.587)],
    ])
    m.loft([
        [(.165,-.148,1.464), (.218,-.094,1.492), (.216,-.009,1.505), (.179,.01,1.504), (.134,-.126,1.479)],
        [(.158,-.164,1.49), (.216,-.106,1.515), (.215,-.026,1.517), (.163,-.002,1.52), (.136,-.127,1.5)],
        [(.148,-.175,1.568), (.185,-.124,1.566), (.198,-.041,1.56), (.15,-.021,1.57), (.122,-.127,1.564)],
        [(.131,-.186,1.664), (.181,-.135,1.684), (.194,-.04,1.707), (.15,-.025,1.708), (.116,-.144,1.662)]
    ], 'steel')
    # 中央の菱形の留め具から三本の牙が下がる。
    m.ridge([(1.444,0,-.212,.003,.005), (1.565,0,-.231,.033,.032),
             (1.602,0,-.235,.023,.029), (1.628,0,-.239,.04,.029),
             (1.663,0,-.228,.017,.03), (1.686,0,-.207,.011,.015)], half=True)
    m.ridge([(1.429,.063,-.206,.002,.003), (1.474,.067,-.213,.014,.011),
             (1.551,.071,-.211,.024,.022), (1.578,.074,-.207,.026,.021),
             (1.601,.065,-.2,.008,.013)])
    m.ridge([(1.464,.164,-.148,.006,.01), (1.49,.161,-.161,.012,.014),
             (1.636,.135,-.186,.009,.012), (1.676,.132,-.166,.012,.012)])
    # 眼窩の下縁
    m.loft([[(.083,-.212,1.581),(.093,-.214,1.572),(.098,-.185,1.57),(.084,-.182,1.585)],
            [(.136,-.189,1.635),(.14,-.19,1.619),(.143,-.159,1.616),(.133,-.153,1.637)]], 'gold')

    q = Armour('plume', None, 124)
    q.bones = ['crest1', 'crest2']
    q.oval([(1.866,.028,.052,0,.019), (1.967,.034,.06,0,.026),
            (2.067,.047,.069,0,.032), (2.132,.062,.077,0,.04),
            (2.138,.055,.073,0,.04)], 'red', half=True, power=.74, n=16)
    # 庇から耳当ての奥へ続く金の巻き縁。板の合わせを包む丸い断面。
    band = Armour('headband','head',124,step=.0038)
    a = np.linspace(0,1.27,45)
    profiles = []
    for r, dz in [(.179,0),(.202,0),(.211,.006),(.213,.014),
                  (.211,.027),(.204,.034),(.177,.034)]:
        x = r*np.sin(a)
        profiles.append(np.c_[x, (r+.003)*np.cos(a)-.002, band_base(x)+dz])
    band.from_spine(np.stack(profiles,axis=1),'gold')
    return [h, m, q, band]


def band_base(x):
    return 1.67+.018*(x/.2)**1.7


def torso():
    c = Armour('chest', 'chest', 694, step=.0065)
    # 胴を一枚の曲面に絞る。首回りは縁を低くして暗い開口を残す。
    def breast(r, a, i):
        x, y, z = r.T
        f = np.maximum(0, np.cos(a))
        z -= [.01, 0, 0, 0, 0, .015, .051, .073, .072][i]*f**2
        y += .004*np.maximum(0, np.cos(a*3))*f**7*np.sin(i/8*np.pi)
        return r
    c.oval([(1.043,.17,.128,0,.018), (1.061,.179,.141,0,.012),
            (1.167,.24,.185,0,.002), (1.253,.272,.209,0,.003),
            (1.337,.28,.205,0,.006), (1.403,.249,.192,0,.009),
            (1.455,.203,.173,0,.01), (1.473,.192,.169,0,.01),
            (1.477,.173,.154,0,.01)], half=True, n=32, power=.88, shape=breast)
    c.oval([(1.369,.172,.17,0,-.01), (1.397,.191,.18,0,-.012),
            (1.422,.185,.177,0,-.009), (1.446,.149,.144,0,0)], 'navy', half=True)
    # くびれの裾。脇を開いて腰にかぶせる。
    c.oval([(1.003,.17,.144,0,.02), (1.019,.204,.16,0,.019),
            (1.036,.198,.159,0,.019), (1.071,.163,.145,0,.016)],
           half=True, n=24, power=.83)

    trim = Armour('badge', 'chest', 320, step=.021)
    # 胸の金具の側枝を板からそのまま折り出す。先端は両脇へ反る。
    rings = []
    for z, w, lift, y in [
        (1.067,.049,-.024,-.149), (1.084,.024,-.009,-.158),
        (1.142,.021,.001,-.184), (1.154,.036,-.01,-.19),
        (1.163,.062,-.018,-.193), (1.172,.082,-.013,-.195),
        (1.184,.1,.002,-.198), (1.196,.067,-.005,-.201),
        (1.211,.047,-.007,-.204), (1.242,.028,-.002,-.209),
        (1.25,.051,-.008,-.211), (1.257,.078,-.009,-.211),
        (1.27,.097,-.009,-.211), (1.279,.109,-.002,-.211),
        (1.292,.072,-.003,-.21), (1.316,.047,-.003,-.207),
        (1.329,.053,.006,-.205), (1.345,.103,.005,-.199),
        (1.356,.178,.009,-.195), (1.389,.183,.027,-.194),
        (1.393,.027,-.003,-.18), (1.407,.003,0,-.179)]:
        dy = w*w*1.23
        rings.append([(0,y-.024,z), (.55*w,y+.33*dy-.009,z+lift*.36), (w,y+dy,z+lift),
                      (w,y+dy+.022,z+lift), (0,y+.034,z)])
    trim.loft(rings, 'gold', half=True)

    p = Armour('pauldron', 'clav', 890)
    # 外端は反り上げ、内端は胸の前まで金縁を回す。
    def shell(r, a, i):
        x, y, z = r.T
        z += (.113*np.maximum(0, np.sin(a))**5 + .027*np.maximum(0, -np.sin(a))) * [1, 1, 1, .64, .32, .05, 0][i]
        return r
    p.oval([(1.265,.158,.174,.333,.006), (1.275,.174,.185,.333,.006),
            (1.307,.174,.187,.333,.006), (1.395,.152,.185,.335,.008),
            (1.444,.119,.148,.337,.012), (1.48,.055,.081,.33,.015),
            (1.484,.02,.04,.323,.015)], power=.75, n=24, shape=shell)
    p.ridge([(1.33,.442,.015,.021,.08), (1.37,.47,.017,.041,.12),
             (1.426,.49,.017,.044,.09), (1.463,.518,.017,.028,.061),
             (1.531,.561,.02,.002,.005)])
    p.ridge([(1.28,.418,-.066,.019,.026), (1.302,.443,-.077,.041,.081),
             (1.356,.479,-.087,.044,.088), (1.38,.521,-.09,.005,.029)])
    # 兜の下で胸飾りを受ける肩当ての内縁。
    p.loft([
        [(.158,-.14,1.294), (.194,-.177,1.278), (.24,-.167,1.277), (.229,-.102,1.277), (.164,-.087,1.294)],
        [(.155,-.156,1.314), (.182,-.179,1.307), (.214,-.176,1.313), (.202,-.104,1.317), (.161,-.088,1.318)],
        [(.163,-.161,1.402), (.191,-.16,1.405), (.201,-.135,1.412), (.205,-.058,1.406), (.168,-.032,1.401)],
        [(.176,-.119,1.451), (.199,-.117,1.453), (.203,-.09,1.453), (.201,-.033,1.446), (.168,-.027,1.443)]
    ], 'gold')
    return [c, trim, p]


# 胸甲の背側に沿わせた札。下端を浮かせて、その下に次の板の上端を差し込む。
# 部品名、裾の中心高、幅（片側）、高さ、左右の跳ね上がり、面数
BACK_PLATES = [
    ('mantle', 1.265, .195, .143, .091, 216),
    ('plate1', 1.187, .175, .115, .075, 136),
    ('plate2', 1.118, .146, .107, .064, 128),
    ('plate3', 1.061, .116, .096, .053, 108),
]
BACK_SIZES = {p[0]: p[1:5] for p in BACK_PLATES}


def sweep(u):
    return u*(1.28 - .28*u)


def backplates():
    plates = []
    # 胴の断面と同じ丸みを使い、肩から脇腹へ回り込む。
    width_at = PchipInterpolator([1.043,1.061,1.167,1.253,1.337,1.403,1.455],
                                 [.17,.179,.24,.272,.28,.249,.203])
    depth_at = PchipInterpolator([1.043,1.061,1.167,1.253,1.337,1.403,1.455],
                                 [.146,.153,.187,.212,.211,.201,.183])
    for name, base, w, height, lift, tris in BACK_PLATES:
        plate = Armour(name, 'chest', tris, step=.0052)
        rings = []
        for f, proud in [(0,.025),(.055,.042),(.16,.045),(.52,.034),(.85,.018),(1,-.002)]:
            u = np.linspace(0,1,31)
            x = w*u
            z = base + height*f + sweep(x/w)*lift*(1-.74*f**2)
            depth = depth_at(z) * np.maximum(0, 1 - (x/width_at(z))**(2/.88))**(.88/2)
            # 中央は鎬を立て、端は下の胴に収める。
            y = depth + (proud + .014*(1-u)**4)*(1-.84*u**2) - .014*u**7
            rings.append(np.c_[x,y,z])
        # 断面を縦に取り、反りのある裾まで表裏を平行に結ぶ。鏡面側の断面は開放。
        g = np.stack(rings,axis=1)
        inner = g[:, ::-1].copy()
        inner[:,:,1] -= .043
        plate.from_spine(np.concatenate((g,inner),axis=1))
        plates.append(plate)
    # 背面の腰帯を留める金の枠と、丸頭の鋲。前の腰飾りと同じ菱形。
    clasp = Armour('clasp','hips',196,step=.0043)
    outline = np.array([(0,-.103),(.06,-.061),(.087,.004),(.098,.043),(.055,.058),(0,.067)])
    clasp.loft([np.c_[outline[:,0]*s, y-.75*(outline[:,0]*s)**2, .942+outline[:,1]*s]
                for s,y in [(.91,.14),(1,.179),(.94,.201),(.72,.213),(.59,.211),(.32,.218)]],
               'gold', half=True)
    a = np.linspace(0,np.pi,17)
    clasp.loft([np.c_[np.sin(a)*r,a*0+y,.94-np.cos(a)*r]
                for r,y in [(.039,.203),(.039,.22),(.032,.229),(.019,.235),(.006,.237)]],
               'steel', half=True)
    return plates+[clasp]


def waist():
    w = Armour('waist', 'hips', 670)
    w.oval([(.789,.158,.116,0,.015), (.913,.183,.138,0,.012),
            (.975,.185,.14,0,.015), (1.027,.163,.14,0,.015)], 'navy', half=True)
    # 腰の左右に末広がりの草摺。前後の裾を少し持ち上げる。
    panels = [
        [(.147,-.115,.842), (.212,-.115,.799), (.274,-.055,.781), (.265,.09,.794),
         (.184,.162,.855), (.053,.18,.852), (.053,.153,.865), (.238,.04,.801), (.139,-.092,.839)],
        [(.139,-.129,.874), (.211,-.121,.82), (.268,-.052,.80), (.255,.085,.815),
         (.169,.165,.866), (.046,.18,.874), (.043,.15,.878), (.222,.042,.805), (.123,-.096,.86)],
        [(.069,-.153,.965), (.173,-.121,.946), (.234,-.048,.936), (.22,.082,.928),
         (.141,.15,.932), (.026,.17,.946), (.025,.138,.95), (.197,.038,.934), (.067,-.126,.961)],
        [(.055,-.148,.996), (.161,-.124,.978), (.224,-.042,.961), (.212,.08,.958),
         (.133,.144,.965), (.018,.164,.977), (.019,.135,.971), (.184,.038,.958), (.049,-.119,.992)]
    ]
    w.loft(panels)
    w.ridge([(.707,0,-.115,.012,.022), (.736,0,-.144,.042,.03),
             (.807,0,-.159,.073,.029), (.879,0,-.157,.055,.026)], half=True)
    w.ridge([(.767,0,-.164,.01,.027), (.814,0,-.185,.083,.031),
             (.896,0,-.177,.108,.036), (.907,0,-.161,.079,.021)], half=True)
    w.ridge([(.85,0,-.19,.014,.026), (.884,0,-.195,.079,.029),
             (.979,0,-.17,.126,.031), (1.001,0,-.159,.02,.025)], half=True)
    # 銀色の丸い留め鋲。
    a = np.linspace(0, np.pi, 13)
    w.loft([np.c_[np.sin(a)*r, a*0+y, .934-np.cos(a)*r]
            for r, y in [(.047,-.195), (.047,-.215), (.038,-.228), (.025,-.235), (.009,-.238)]],
           'steel', half=True)
    return [w]


def limbs():
    j = Part('joints', voxel=.01, tris=306)
    j.bones = ['hips', 'spine', 'chest', 'neck', 'thigh', 'shin', 'foot', 'clav', 'arm', 'fore', 'hand']
    for pts in ([(0,.02,.842,.129),(0,.02,1.02,.132),(0,.02,1.27,.142),(0,.02,1.49,.09)],
                [(.075,.02,.867,.078),(.14,.02,.808,.074),(.15,-.02,.53,.05),(.173,.03,.12,.049)],
                [(.216,.02,1.36,.061),(.36,.02,1.33,.056),(.392,.045,1.03,.042),(.437,-.02,.68,.041)]):
        j.chain(pts, n=3, k=.017, mat='navy', mirror=pts[0][0] != 0)
    u = Armour('upperarm', 'arm', 206)
    u.oval([(1.053,.059,.068,.388,.043), (1.065,.071,.078,.387,.043),
            (1.246,.08,.087,.368,.028), (1.295,.063,.071,.362,.024)], power=.69, n=16)
    f = Armour('gauntlet', 'fore', 360)
    f.oval([(.67,.063,.069,.439,-.018), (.714,.079,.084,.433,-.009),
            (.772,.094,.099,.427,.002), (.949,.078,.085,.4,.032),
            (.985,.074,.082,.396,.038), (.988,.073,.081,.396,.038),
            (1.023,.067,.076,.392,.044), (1.031,.059,.067,.392,.044)], n=18, power=.77)
    h = Part('hand', voxel=.0056, tris=290, bone='hand', soft=.003)
    h.box((.447,-.041,.65),(.065,.057,.063),round=.029,k=.005)
    for z in (.695,.666,.637,.608):
        h.cone((.411,-.088,z),(.473,-.09,z-.007),.019,.018,k=.002)
    h.cone((.404,-.023,.685),(.4,-.083,.651),.027,.022,k=.005)
    h.cone((.432,-.026,.693),(.424,-.025,.76),.047,.041,k=.006,mat='navy')

    t = Armour('thigh', 'thigh', 352)
    def thigh(r, a, i):
        if i >= 3:
            r[:,2] -= (.094 if i == 4 else .085)*ss(-.13,.96,-np.cos(a))
        return r
    t.oval([(.563,.062,.077,.15,-.015), (.582,.07,.081,.15,-.012),
            (.72,.09,.1,.148,.003), (.804,.096,.107,.143,.014),
            (.838,.09,.103,.141,.019)], power=.81, n=20, shape=thigh)
    s = Armour('greave', 'shin', 592)
    def shin(r, a, i):
        # 正面の裾の広がりを残し、裏側はふくらはぎを張り出して踵で絞る。
        back = ss(-.35,.82,-np.cos(a))
        r[:,0] += [-.05,-.048,-.04,.027,.032,.012,0,0][i]*back*np.sin(a)
        r[:,1] += [-.031,-.03,-.018,.024,.028,.009,-.006,-.009][i]*back
        r[:,2] -= [0,0,0,0,0,.026,.05,.052][i]*back
        if i < 2:
            r[:,2] += .079*np.maximum(0,np.cos(a))**2.6 + .042*np.maximum(0,-np.cos(a))**5
        if i >= 5:
            r[:,2] -= .015*np.maximum(0, np.cos(a))**2
        return r
    s.oval([(.11,.105,.11,.174,.026), (.124,.105,.113,.174,.026),
            (.228,.098,.101,.17,.027), (.339,.088,.111,.161,.012),
            (.422,.081,.109,.158,-.001), (.5,.072,.087,.153,-.014),
            (.558,.072,.081,.15,-.02), (.571,.063,.071,.15,-.02)],
           n=20, power=.83, shape=shin)
    s.ridge([(.485,.153,-.11,.004,.02), (.519,.152,-.106,.035,.031),
             (.569,.15,-.103,.035,.035), (.626,.149,-.099,.019,.025),
             (.68,.148,-.091,.002,.006)])
    b = Armour('boot', 'foot', 444)
    b.oval([(.002,.109,.161,.176,-.046), (.014,.113,.168,.176,-.046),
            (.05,.111,.166,.176,-.046), (.065,.109,.162,.176,-.046),
            (.096,.105,.154,.175,-.039), (.129,.097,.141,.174,-.023),
            (.159,.081,.117,.173,.002), (.19,.067,.082,.173,.014)],
           n=20, power=.71)
    return [j, u, f, h, t, s, b]


# 左前腕に沿う丸盾。中心から縁まで回転断面で作り、裏の窪みに把手を渡す。
SHIELD = np.array([-.527, -.015, .788])
OUT = unit([-.884, -.344, -.311])
ACROSS = unit(np.cross([0, 0, 1], OUT))
UP = np.cross(OUT, ACROSS)

# 剣は tool の座標系。軸に直交する二方向を刃幅と鎬に使う。
GRIP = np.array(BONES['toolL'][1])
AXIS = unit([-.454, -.818, -.374])
EDGE = unit(np.cross([0, -1, 0], AXIS))
FLAT = np.cross(AXIS, EDGE)


def weapons():
    d = Armour('shield', 'fore', 800, only=True, step=.0064)
    a = np.arange(48)*np.pi/24
    radial = np.cos(a[:, None])*ACROSS + np.sin(a[:, None])*UP
    d.loft([SHIELD + t*OUT + r*radial for r,t in [
        (.055,-.005), (.245,-.027), (.32,-.044), (.341,-.037), (.346,-.022),
        (.34,.002), (.31,.027), (.275,.044), (.267,.047), (.26,.059),
        (.244,.061), (.188,.069), (.177,.065), (.165,.086), (.115,.114),
        (.047,.132), (.012,.135)]])
    d.loft([SHIELD + t*OUT + r*radial[::4] for r,t in
            [(.044,-.125), (.051,-.116), (.047,-.039), (.081,.002)]], 'goldd')

    blade = Armour('blade', 'tool', 262, only='R', step=.0057)
    def section(t, w, d, outline):
        return [GRIP + t*AXIS + u*w*EDGE + v*d*FLAT for u, v in outline]
    # 両刃。白い刃先、青銀の樋、細い中央の峰。
    profile = [(0,1),(.54,.61),(.73,.72),(1,.07),(1,-.07),(.73,-.72),
               (.54,-.61),(0,-1),(-.54,-.61),(-.73,-.72),(-1,-.07),(-1,.07),
               (-.73,.72),(-.54,.61)]
    blade.loft([section(t,w,d,profile) for t,w,d in [
        (.093,.073,.023), (.158,.079,.024), (.497,.073,.021),
        (.596,.061,.018), (.683,.041,.014), (.745,.014,.006),
        (.768,.001,.001)]], 'steel')

    h = Armour('grip', 'tool', 408, only='R', step=.006)
    def round_section(t, w, d):
        return section(t,w,d,[(np.cos(a),np.sin(a)) for a in np.arange(12)*np.pi/6])
    h.loft([round_section(t,r,r) for t,r in [
        (-.17,.015),(-.152,.036),(-.128,.032),(-.119,.022),(.102,.022)]], 'gold')
    h.loft([round_section(t,w,d) for t,w,d in [
        (.001,.067,.053),(.032,.1,.073),(.069,.157,.061),(.103,.136,.045),
        (.134,.117,.03),(.151,.079,.019)]], 'gold')
    q = [(0,1),(.89,.72),(1,.1),(.89,-.72),(0,-1),(-.89,-.72),(-1,-.1),(-.89,.72)]
    h.loft([section(t,w,d,q) for t,w,d in [
        (.063,.069,.063),(.117,.064,.058),(.182,.057,.046),(.258,.032,.035),
        (.29,.003,.022)]], 'gold')
    return [d, blade, h]


def parts():
    return helmet() + torso() + waist() + limbs() + weapons() + backplates()


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def mix(a, b, amount):
    return a + (b - a) * np.clip(amount, 0., 1.)[:, None]


def engraving(P):
    u, v = (P-SHIELD) @ ACROSS, (P-SHIELD) @ UP
    r = np.hypot(u, v)
    # 外周の二本線の間に刻印を収める。
    a = np.arctan2(v, u)*14/np.pi
    t = a % 1
    h = (r - .205)/.029
    # 山形、渦、斜線の向きを交互に変えながら一周させる。
    k = (np.floor(a).astype(int)+14) % 7
    u = np.where(k%2 == 0, t, 1-t)
    peak = np.minimum(abs(u-(.14+.38*h)), abs(u-(.83-.26*h)))
    hook = abs(np.hypot(u-.5,(h-.67)*.67)-.24)
    hook = np.where((h>.67) | (u<.46),hook,abs(u-.74+.38*(h-.67)))
    hook = np.minimum(hook, np.where(h<.3,abs(u-.27-.8*h),1.))
    slash = abs(u-.2-.55*h)
    notch = np.where((u>.20)&(u<.78),abs(h-.52),1.)
    glyph = np.choose(k, [peak,hook,slash,np.minimum(peak,notch),hook,np.minimum(slash,notch),peak])
    ring = np.minimum(abs(r-.183), abs(r-.253))
    return r, ss(.005,.001,ring), ss(.118,.032,glyph)*ss(.62,.44,abs(h-.5))


def rear_joint(part, x, z):
    """板の切れ目。溝、落ち影、縁の照りを同じ曲線から求める。"""
    if part == 'helmet':
        return z - 1.527 - .047*(abs(x)/.19)**1.65
    if part == 'pauldron':
        return z - 1.306 - .086*ss(.405,.508,x) - .029*ss(.274,.17,x)
    if part == 'waist':
        return z - (.948 - .12*x)
    return z - 1.389 - .047*(x/.218)**2


def paint(part, P, N, C, noise):
    x, y, z = P.T
    nx, ny, nz = N.T
    palette = {k: np.array(v) / 255 for k, v in PALETTE.items()}
    silver, blue, white = palette['skin'], palette['shade'], palette['steel']
    gold, dark, lemon = palette['gold'], palette['goldd'], palette['light']
    ink, navy = palette['black'], palette['navy']
    if part == 'joints':
        return C
    if part == 'headband':
        lip = z-band_base(x)
        C = mix(dark,gold,ss(-.002,.018,lip))
        C = mix(C,lemon,.88*ss(.68,.24,x/.21))
        C = mix(C,np.array([1.,.992,.76]),.90*ss(.009,.002,abs(lip-.026)))
        C = mix(C,dark,.61*ss(.013,.001,lip))
        return C
    if part in BACK_SIZES:
        base, w, height, lift = BACK_SIZES[part]
        u = x/w
        lip = z - base - sweep(u)*lift
        # 上の板の落ち影と下の板の研ぎ出し。正中の鎬から両脇に光が流れる。
        turn = ss(.04,.50,u)
        value = .49 + .42*ss(.15,.42,lip/height) - .48*turn + .27*ss(.7,1,u)
        value -= .62*ss(.47,.72,lip/height)
        C = mix(np.array([.38,.48,.71]),silver,value)
        C = mix(C,white,.69*ss(.36,.04,abs(u-.38-.17*lip/height)))
        C = mix(C,white,.90*ss(.020,.005,lip))
        C = mix(C,np.array([.28,.34,.56]),ss(.004,-.003,lip))
        if part == 'mantle':
            C = mix(C,ink,.86*ss(.009,.002,abs(lip-.023)))
            rim = mix(gold,lemon,.76*ss(.76,.14,u))
            rim = mix(rim,dark,.88*ss(.011,0,lip))
            rim = mix(rim,np.array([1.,.976,.65]),ss(.009,.002,abs(lip-.017)))
            C = mix(C,rim,ss(.024,.016,lip))
        C = mix(C,navy,.66*ss(.68,.12,ny))
        if part == 'mantle':
            # 背当ての上端を襟の下に収める。
            line = rear_joint('chest',x,z)
            C = mix(C,ink,.84*ss(.008,.001,abs(line+.003)))
            C = mix(C,mix(gold,lemon,ss(.02,0,line)),ss(-.004,.004,line))
        return C
    if part == 'clasp':
        r = np.hypot(x,z-.94)
        frame = ss(.20,.218,y+.75*x*x)
        C = mix(dark,lemon,ss(.18,.205,y+.75*x*x))
        C = mix(C,gold,.93*frame)
        C = mix(C,ink,ss(.054,.044,r))
        stud = mix(np.array([.42,.52,.75]),silver,ss(-.47,.67,nz+.37*ny))
        stud = mix(stud,white,ss(.022,.005,np.hypot(x-.008,z-.953)))
        C = mix(C,stud,ss(.042,.035,r))
        return C
    if part == 'plume':
        flutes = np.cos(x*311 + y*94 + z*1.7)
        return mix(C, np.array([.48, .015, .035]), .52*ss(2.07,1.88,z) + .06*flutes)

    if part == 'hand':
        C = mix(C, np.array([.91,.58,.14]), (C[:,0]>.6)*(z<.711))
    if part == 'helmet':
        # 顔のない兜の暗がりと、額からこめかみへ流れる金の段。
        hollow = (z>1.526) & (z<1.686) & (y<-.076) & (C[:,2]>.8)
        C = mix(C, ink, hollow)
        flap = (C[:,2]<.5) & (C[:,0]>.8) & (z>1.65)
        border = np.minimum(.018 + .045*ss(1.86,1.70,z), .056 - .98*ss(1.772,1.92,z)*x)
        C = mix(C, silver, flap*(y > border))
    elif part == 'visor':
        edge = (x>.152) & (z < 1.49 + (x-.151)*.65)
        C = mix(C, gold, edge)
    elif part == 'chest':
        C = mix(C, gold, (z > 1.389 + .047*(x/.218)**2) & (C[:,0]>.6) & (y>-.116))
        # 襟と胸板が重なる端まで同じ色で巻き、首の開口を一続きにする。
        opening = (z > 1.386 + .020*(x/.18)**2) & (y < -.045) & (x < .178)
        C = mix(C, navy, opening)
        C = mix(C, navy, (z<1.028) & (z>1.) & (x<.138) & (y<-.104) & (z<1.052-.31*x))
    elif part == 'pauldron':
        shell = C[:,2] > .65
        edge = (z < 1.306 + .086*ss(.405,.508,x) + .029*ss(.274,.17,x)) | ((x<.195) & (y<-.042))
        C = mix(C, gold, edge)
    elif part == 'waist':
        C = mix(C, gold, ((z > .975 - .12*x) | ((z<.805) & (x>.196))) & (C[:,0]>.7))
        w = np.interp(z, [.706,.744,.766,.786,.814,.855,.863,.884,.975,1.005],
                      [.013,.05,.058,.04,.081,.091,.044,.079,.128,.009])
        center = (C[:,2]<.5) & (C[:,0]>.8) & (y<-.115) & (x<.13)
        C = mix(C, silver, center*(x<w-.016)*(z>.727)*(z<.975)*
                ((z>.866+x*.42) | ((z<.845+x*.47) & (z>.795+x*.39)) | (z<.762+.49*x)))
        C = mix(C, blue, ss(.008,.001,abs(np.hypot(x,z-.934)-.041))*(y<-.203))
    elif part == 'gauntlet':
        C = mix(C, gold, z>.977+.17*(x-.39))
        C = mix(C, np.array([.87,.51,.1]), z<.741-.53*(x-.425))
    elif part == 'greave':
        C = mix(C, gold, (z>.48+.29*abs(x-.152)) & (z<.577) & (y<.013))
        edge = .11+.079*ss(.095,.005,abs(x-.174))*ss(.02,-.052,y)
        C = mix(C, navy, z<edge+.004)
    elif part == 'boot':
        edge = .168-.37*abs(x-.176)
        C = mix(C, gold, (z<.052) | (z>edge-.019))
        C = mix(C, navy, (z>edge+.013) & (z>.125))
    elif part == 'shield':
        r, line, glyph = engraving(P)
        front = (P-SHIELD) @ OUT
        C = mix(C, blue, (front<.00)*.68)
        C = mix(C, gold, (r<.267) & (front>.026))
        C = mix(C, lemon, .66*ss(.27,.18,r)*(front>.047))
        C = mix(C, dark, .51*ss(-.15,-.37,.71*nz-.27*ny+.53*nx)*(r<.267)*(front>.047))
        C = mix(C, dark, .67*ss(.003,-.02,front)*(r<.184))
    elif part == 'blade':
        t = (P-GRIP) @ AXIS
        w = np.interp(t, [.093,.158,.497,.596,.683,.745,.768],
                      [.073,.079,.073,.061,.041,.014,.001])
        u = ((P-GRIP) @ EDGE)/w
        C = mix(C, np.array([.31,.39,.60]), (abs(u)<.69)*(t<.729))
        C = mix(C, blue, .81*(u<-.065)*(u>-.67)*(t<.727))
        C = mix(C, white, abs(u)<.065)
    elif part == 'grip':
        t, xg = (P-GRIP) @ AXIS, (P-GRIP) @ EDGE
        r = np.hypot(t-.168, xg)
        C = mix(C, dark, (t<-.041) & (t>-.119))
        C = mix(C, lemon, ss(.012,.003,abs(r-.034)))
        C = mix(C, dark, .54*ss(.022,.015,r))

    # 白銀には青みのある反射を残し、金は縁の明部と琥珀色の照り返しを分ける。
    metal = (C[:,0]>.65) & (C[:,2]>.65)
    gilt = (C[:,0]>.87) & (C[:,2]<.53)
    light = .71*nz - .49*ny - .22*nx
    C = mix(C, blue, metal*(.47*ss(.44,.08,light) + .145*ss(.0,-.7,nz)))
    C = mix(C, white, metal*.86*ss(.55,.73,light))
    C = mix(C, dark, gilt*(.72*ss(.29,-.16,light) + .15*ss(.7,1.,nx)))
    C = mix(C, lemon, gilt*.92*ss(.46,.8,light))
    # 磨いた銀の反射。装甲ごとに稜線が光を切る位置を変える。
    if part == 'pauldron':
        shadow = 1.38 + .51*(x-.335) - z - .08*(y+.115)
        C = mix(C, blue, .90*ss(-.004,.005,shadow)*metal)
    elif part == 'chest':
        shadow = 1.125 + 1.05*x - z
        C = mix(C, blue, .55*ss(-.012,.008,shadow)*metal*ss(.045,-.11,y))
    elif part in ('upperarm', 'thigh', 'gauntlet', 'greave', 'boot'):
        mid = {'upperarm':.378, 'thigh':.145, 'gauntlet':.42, 'greave':.164, 'boot':.175}[part]
        cut = (x-mid) + .041
        if part == 'greave':
            cut -= .39*(z-.32)
            # 正面の縦の稜と、斜めに切り替わる反射。
            face = ss(.023,-.096,y)*metal
            C = mix(C, silver, .6*face)
            C = mix(C, white, ss(-.001,-.018,cut)*face)
            C = mix(C, white, ss(.012,.002,abs(x-.166-.018*(z-.32)))*.56*face)
        if part == 'boot':
            cut -= .038
        C = mix(C, blue, .55*ss(-.006,.005,cut)*metal*ss(.06,-.055,y))
    # 額の三枚の金板。上へ広がる縁と細い反射を稜に沿わせる。
    if part == 'helmet':
        t = np.arctan2(x, .008-y)
        leaf = t - 3.5*(z-1.66)
        face = gilt * (z > 1.646) * (y < .027)
        C = mix(C, np.array([1.,.759,.219]), .53*face*(leaf<.64))
        C = mix(C, dark, face*(.58*ss(.065,.003,abs(leaf-.35)) + .45*ss(.046,.002,abs(leaf-.82))))
        C = mix(C, lemon, face*(.65*ss(.06,.008,abs(leaf-.46)) + .83*ss(.05,.003,abs(leaf-.92))))
        shine = np.hypot((x-.052-2.8*(z-1.75)**2)/.0075,(z-1.758)/.045)
        C = mix(C, np.array([1.,.986,.681]), .84*ss(1.,.58,shine)*face)
    elif part == 'shield':
        cap = (r < .265) & (front > .042)
        shine = ss(.28,.43,nz-.29*ny)
        C = mix(C, np.array([1.,.93,.45]), .85*cap*shine)
        # 凸面を斜めに横切る明暗の境。外周の刻印はつぶさない。
        d = (P-SHIELD) @ UP + .37*((P-SHIELD) @ ACROSS) + .39*(r-.16)
        C = mix(C, np.array([.71,.409,.10]), .50*ss(.066,.027,d)*cap)
        C = mix(C, np.array([1.,.953,.60]), ss(.033,.003,abs(d-.075))*.28*cap)
        C = mix(C, np.array([1.,.87,.41]), .37*cap*ss(.021,.003,abs(r-.218)))
        C = mix(C, dark, (line*.91 + glyph*.78)*cap)
    elif part == 'badge':
        C = mix(C, np.array([1.,.76,.205]), .84*ss(-.15,-.19,y))
    elif part == 'grip':
        C = mix(C, np.array([1.,.95,.63]), .88*ss(.008,.001,abs(r-.036)))
        C = mix(C, gold, .45*ss(.025,.019,r))
    # 銀板の裏側は空色の陰と光源の映り込みを分ける。
    if part in ('helmet', 'chest', 'pauldron', 'upperarm', 'thigh', 'greave', 'boot', 'gauntlet', 'waist'):
        back = ss(.014, .086, y)
        light = .74*ny + .56*nz - .23*nx
        shine = ss(.68, .93, light)
        rim = ss(.73, .92, nx)*ss(-.4, .44, nz)
        reflected = mix(np.array([.28,.375,.635]), np.array([.77,.835,1.]),
                        .92*ss(-.32,.75,light)+.30*rim)
        reflected = mix(reflected, white, .84*shine)
        if part == 'helmet':
            arc = z - 1.74 + 1.25*x*x
            upper = ss(1.68,1.72,z)
            reflected = mix(reflected,blue,.63*ss(.036,-.008,arc)*upper)
            reflected = mix(reflected,np.array([.35,.45,.70]),.68*ss(.068,.006,abs(z-band_base(x))))
            reflected = mix(reflected,blue,.72*ss(.019,-.009,z-1.58+.40*x))
            gleam = .88*ss(.048,.007,abs(x-.083+.43*arc)) + .66*ss(.067,.006,abs(arc-.065))
        elif part == 'pauldron':
            arc = z - 1.358 - .48*(x-.335)
            gleam = .9*ss(.062,.009,abs(arc-.045))
            reflected = mix(reflected, np.array([.49,.59,.84]), .72*ss(.006,-.008,arc))
        elif part == 'chest':
            gleam = .56*ss(.064,.008,abs(x-.18-.35*(z-1.26)))
            # 背当ての際を一段暗くし、重ねた板の端に奥行きを出す。
            below = ss(.055,.009,x-(.122+.25*(z-1.06)))
            below *= ss(1.037,1.102,z)*ss(1.405,1.34,z)
            reflected = mix(reflected,np.array([.38,.49,.73]),.72*below)
        elif part in ('greave','thigh','gauntlet','upperarm'):
            # 手足の円筒には細い映り込みを一本通し、外側の反射と分ける。
            direction = nx+.19+.30*nz
            shade = ss(.12,.74,direction)
            reflected = mix(reflected,np.array([.34,.425,.64]),.56*shade)
            reflected = mix(reflected,blue,.61*ss(.09,.64,-direction))
            gleam = .99*ss(.36,.052,abs(direction))*ss(.35,.76,ny)
            if part == 'greave':
                reflected = mix(reflected,blue,.66*ss(.38,.26,z))
                gleam *= .47+.53*ss(.24,.4,z)
                gleam += ss(.068,.015,abs(z-.421-.044*nx))*ss(.82,.94,ny)
        else:
            gleam = .88*ss(.47,.049,abs(nx+.18+.36*nz)) * ss(.42,.78,ny)
        reflected = mix(reflected, white, gleam)
        C = mix(C, reflected, back*metal)
        brass = mix(np.array([.61,.29,.035]), np.array([1.,.72,.105]), ss(-.16,.76,light))
        brass = mix(brass, np.array([1.,.96,.53]), .94*ss(.78,.935,light))
        C = mix(C, brass, back*gilt)
        if part in ('helmet','chest','pauldron','waist'):
            edge = rear_joint(part,x,z)
            if part == 'helmet':
                back *= ss(.082,.125,y)
            elif part == 'pauldron':
                # 折り返しの溝は銀板の端で止め、金の突起には回さない。
                back *= shell
            elif part == 'chest':
                edge = -edge
            elif part == 'waist':
                edge = -edge
                back *= (gilt | metal)
            if part != 'helmet':
                # 金の折り返し。外側を飴色に落とし、天端を細く光らせる。
                gilding = mix(brass,dark,.74*ss(-.009,-.039,edge))
                gilding = mix(gilding,np.array([1.,.95,.54]),ss(.012,.003,abs(edge+.008)))
                C = mix(C,gilding,ss(.002,-.006,edge)*back)
            C = mix(C,np.array([.19,.24,.405]), .86*ss(.008,.001,abs(edge-.003))*back)
            C = mix(C,white,.84*ss(.012,.003,abs(edge-.015))*back)
        if part == 'greave':
            C = mix(C, navy, ss(.018,.052,y)*ss(.494,.525,z))
        if part == 'boot':
            C = mix(C, navy, ss(.066,.105,y)*ss(.078,.144,z))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'joints': .87, 'plume': .65, 'blade': .25, 'visor': .49}.get(part, .41)
    def f(q):
        h = np.zeros(len(q))
        finish = np.full(len(q), rough)
        if part == 'chest':
            x,y,z = q.T
            finish[(z>1.385) & (x<.18) & (y<-.045)] = .86
        if part == 'shield':
            r, ring, glyph = engraving(q)
            h = -(.0024*ring + .002*glyph)*ss(.028,.044,(q-SHIELD) @ OUT)
        if part == 'grip':
            t, u = (q-GRIP) @ AXIS, (q-GRIP) @ EDGE
            r = np.hypot(t-.168, u)
            h = .004*ss(.012,.003,abs(r-.035)) + .0016*ss(.029,.016,r)
        if part in ('helmet', 'visor', 'badge', 'greave'):
            x,y,z = q.T
            if part == 'helmet':
                # 庇の下は反射を抑え、空洞の黒を保つ。
                h = -.65*np.minimum(x,.116)*ss(-.015,-.15,y)*ss(1.44,1.606,z)
                finish[(z<1.677) & (y<-.07) & (z>1.52)] = .93
            elif part == 'badge':
                h = -.74*x
            elif part == 'visor':
                h = -.32*np.minimum(x,abs(x-.071)) * ss(-.172,-.213,y)
            else:
                h = -.48*abs(x-.151)*ss(.045,.029,abs(x-.151))*ss(.466,.49,z)*ss(-.064,-.105,y)
        if part in BACK_SIZES:
            x,y,z = q.T
            base,w,height,lift = BACK_SIZES[part]
            lip = z-base-sweep(x/w)*lift
            h = .003*ss(.014,0,lip) + .004*ss(.033,0,x)
            if part == 'mantle':
                h -= .0024*ss(.008,0,abs(lip-.023))
            finish[:] = .3
        if part in ('helmet','chest','pauldron','upperarm','gauntlet','thigh','greave','boot','waist'):
            finish -= .10*ss(.014,.086,q[:,1])
        if part in ('helmet','chest','pauldron','waist'):
            x,y,z = q.T
            edge = rear_joint(part,x,z)
            mask = ss(.067,.12,y)
            if part == 'pauldron':
                mask *= ss(.50,.45,x)
            h -= .0038*ss(.010,0,abs(edge))*mask
        return h, np.ones(len(q)), np.full(len(q), .5), finish
    return f
