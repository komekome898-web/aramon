"""ザン。背から生える大鎌と、胸の前で組んだ小さい腕を持つ虫の忍び。"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from sculpt import Part, smoothstep as ss

NAME = 'zan'
MOTION = 'biped'
CRISP = True
EXTRA = {'glow': .64, 'dim': .275}
PALETTE = {
    'skin': (91, 98, 126), 'shade': (65, 65, 94), 'rim': (119, 128, 158),
    'back': (80, 81, 104), 'deep': (52, 54, 72), 'joint': (30, 29, 40),
    'black': (18, 17, 25), 'blue': (132, 160, 194), 'steel': (207, 224, 243),
    'eye': (229, 41, 9), 'ember': (125, 23, 14),
}
SHADE = (.56, .56, .66)
BONES = {
    'hips':   (None,     (0, .02, .990), (0, .02, 1.070)),
    'spine':  ('hips',   (0, .02, 1.070), (0, .02, 1.225)),
    'chest':  ('spine',  (0, .02, 1.225), (0, .02, 1.540)),
    'neck':   ('chest',  (0, 0, 1.540), (0, -.040, 1.625)),
    'head':   ('neck',   (0, -.040, 1.625), (0, -.065, 1.890)),
    'thighL': ('hips',   (.102, .020, .990), (.111, -.036, .565)),
    'shinL':  ('thighL', (.111, -.036, .565), (.060, .032, .110)),
    'footL':  ('shinL',  (.060, .032, .110), (.086, -.145, .040)),
    'clavL':  ('chest',  (.105, .130, 1.555), (.355, .147, 1.785)),
    'armL':   ('clavL',  (.355, .147, 1.785), (.570, .105, 1.450)),
    'foreL':  ('armL',   (.570, .105, 1.450), (.675, .212, .765)),
    'handL':  ('foreL',  (.675, .212, .765), (.475, .140, .160)),
}
# 脚の左右間隔より十分小さいなじみ幅にして、反対の膝や爪に重みを渡さない。
BONE_R = {'hips': .14, 'spine': .14, 'chest': .21, 'neck': .09, 'head': .20,
          'thigh': .0085, 'shin': .008, 'foot': .009, 'clav': .09, 'arm': .08, 'fore': .14, 'hand': .14}
BONE_XF = {'head': ((0, -.040, 1.625), (1., 1., .954))}
TEXEL = {'face': 2.45, 'visor': 1.7, 'claw': 1.4, 'fold': 1.15, 'joint': .56,
         'knee': .62, 'elbow': .7, 'waist': .8, 'blade': .95, 'foot': .9}


class Shell(Part):
    """硬い外殻。断面の稜線を保ってつなぎ、角だけに細い丸みを付ける。"""
    def __init__(self, name, bone, tris, only=False):
        super().__init__(name, voxel=.0003, tris=tris, bone=bone, only=only)
        self.pieces = []

    def material_weights(self, P, names):
        w = np.zeros((len(P), len(names)))
        w[:, names.index('skin')] = 1
        return w

    def loft(self, rings, *, half=False, bevel=.15):
        # 断面間を滑らかに補間。輪郭の極大・極小を越えないようにする。
        a = np.array(rings, float)
        length = np.linalg.norm(np.diff(a, axis=0), axis=2).max(axis=1)
        t = np.r_[0., length.cumsum()]
        u = np.concatenate([np.linspace(l, r, max(3, int((r-l)/.005)), endpoint=False)
                            for l, r in zip(t, t[1:])] + [t[-1:]])
        a = PchipInterpolator(t, a)(u)
        # 面取りした角の間は直線。半身のときは正中の端点を残す。
        p = np.roll(a, 1, axis=1) - a
        q = np.roll(a, -1, axis=1) - a
        if half:
            p[:, 0] = q[:, 0] = p[:, -1] = q[:, -1] = 0
        a = np.stack([a + bevel*p, a + .22*bevel*(p+q), a + bevel*q], axis=2)
        a = a.reshape(len(a), -1, 3)
        if half:
            a = a[:, 2:-2]
        spans = []
        for i in range(a.shape[1] - int(half)):
            left, right = a[:, i], a[:, (i+1) % a.shape[1]]
            n = max(1, int(np.linalg.norm(right-left, axis=1).max()/.005))
            spans.append(left[:, None] + (right-left)[:, None] * (np.arange(n)/n)[None, :, None])
        if half:
            spans.append(a[:, -1:])
        a = np.concatenate(spans, axis=1)
        v = a.reshape(-1, 3)
        ids = np.arange(len(v)).reshape(a.shape[:2])
        b = np.roll(ids, -1, axis=1)
        if half:
            ids, b = ids[:, :-1], b[:, :-1]
        i, j, k, l = ids[:-1].ravel(), b[:-1].ravel(), b[1:].ravel(), ids[1:].ravel()
        f = np.vstack([np.c_[i, j, k], np.c_[i, k, l]])
        for end in (0, -1):
            if np.all(a[end, :, 0] == 0):
                continue
            c = a[end].mean(axis=0)
            if half:
                c[0] = 0.
            cap = np.c_[ids[end], b[end], np.full(ids.shape[1], len(v))]
            f = np.vstack([f, cap if end else cap[:, ::-1]])
            v = np.vstack([v, c])
        if (v[f[:, 0]] * np.cross(v[f[:, 1]], v[f[:, 2]])).sum() < 0:
            f = f[:, ::-1]
        self.pieces.append((v, f))

    def stack(self, rows, *, half=False, shape=None, bevel=.22):
        """水平断面 (高さ, 中心x, 中心y, 半幅, 奥行半径, [外側の上がり]) 。"""
        if shape is None:
            a = np.linspace(-np.pi/2, 3*np.pi/2, 13)[:7 if half else 12]
            shape = np.c_[np.cos(a), np.sin(a)].round(6)
        rings = []
        for z, x, y, w, d, *tilt in rows:
            rings.append([(x+w*i, y+d*j, z+(tilt[0] if tilt else 0)*i) for i, j in shape])
        self.loft(rings, half=half, bevel=bevel)

    def across(self, rows, bevel=.13):
        """正中から外へ。各列は x と輪郭上の (y,z) の並び。"""
        self.loft([[(x, y, z) for y, z in section] for x, *section in rows], bevel=bevel)

    def mesh(self, half=False):
        v, f, off = [], [], 0
        for verts, faces in self.pieces:
            v.append(verts)
            f.append(faces + off)
            off += len(verts)
        return np.vstack(v), np.vstack(f)


def head():
    # 額から一続きの二つの尖り。下縁をひさしのように張り出して眼窩を作る。
    visor = Shell('visor', 'head', 650)
    visor.across([
        (0,    (-.327,1.654), (-.345,1.815), (-.243,1.950), (-.200,1.944), (.119,1.858), (-.025,1.732), (-.284,1.657)),
        (.055, (-.308,1.686), (-.326,1.824), (-.225,1.977), (-.182,1.965), (.123,1.873), (-.018,1.742), (-.266,1.683)),
        (.105, (-.279,1.746), (-.292,1.842), (-.188,2.003), (-.144,1.985), (.132,1.909), (-.013,1.752), (-.218,1.731)),
        (.169, (-.223,1.827), (-.233,1.873), (-.129,2.043), (-.083,2.022), (.132,1.948), (.001,1.801), (-.150,1.798)),
        (.219, (-.159,1.873), (-.171,1.913), (-.073,2.081), (-.026,2.059), (.127,1.978), (.020,1.860), (-.099,1.848)),
        (.263, (-.069,1.972), (-.079,2.001), (-.005,2.119), (.025,2.105), (.090,2.048), (.045,1.959), (-.020,1.943)),
        (.282, (.016,2.079), (.013,2.085), (.043,2.134), (.055,2.128), (.071,2.102), (.055,2.077), (.038,2.070)),
    ])
    face = Shell('face', 'head', 650)
    face.across([
        (0,    (-.283,1.584), (-.305,1.638), (-.299,1.661), (-.250,1.860), (-.072,1.972), (.069,1.895), (.153,1.802), (.074,1.621), (-.153,1.570)),
        (.076, (-.247,1.615), (-.277,1.671), (-.263,1.690), (-.224,1.865), (-.064,1.944), (.057,1.875), (.113,1.742), (.057,1.622), (-.131,1.593)),
        (.152, (-.193,1.662), (-.218,1.709), (-.209,1.731), (-.174,1.877), (-.044,1.923), (.061,1.870), (.089,1.784), (.038,1.662), (-.089,1.625)),
        (.203, (-.122,1.715), (-.151,1.756), (-.150,1.773), (-.115,1.877), (-.016,1.908), (.028,1.865), (.051,1.804), (.019,1.715), (-.055,1.683)),
        (.233, (-.070,1.807), (-.086,1.822), (-.086,1.831), (-.065,1.878), (-.017,1.896), (.014,1.876), (.034,1.840), (.007,1.807), (-.037,1.792)),
        (.241, (-.032,1.858), (-.038,1.860), (-.037,1.865), (-.032,1.878), (-.019,1.881), (-.014,1.879), (-.010,1.868), (-.013,1.862), (-.025,1.857)),
    ])
    visor.xf = face.xf = BONE_XF['head']
    return [visor, face]


def sweep(part, path, profile=None, bevel=.2):
    """曲がった腕や爪。各点に、軌道と直交する幅と厚さを指定する。"""
    if profile is None:
        a = np.arange(10) * np.pi/5
        profile = np.c_[np.cos(a), np.sin(a)]
    path = np.asarray(path)
    axis = np.gradient(path[:, :3], axis=0)
    axis /= np.linalg.norm(axis, axis=1)[:, None]
    side = np.cross(axis, [0, -1, 0])
    side /= np.linalg.norm(side, axis=1)[:, None]
    depth = np.cross(side, axis)
    part.loft([[p[:3] + s*(u*p[3]) + d*(v*p[4]) for u, v in profile]
               for p, s, d in zip(path, side, depth)], bevel=bevel)


def torso():
    neck = Shell('joint', None, 196)
    neck.bones = ['hips', 'spine', 'chest', 'neck', 'head']
    neck.stack([(1.003,0,.010,.086,.079), (1.136,0,.015,.084,.084),
                (1.350,0,.015,.121,.121), (1.539,0,-.012,.110,.107),
                (1.688,0,-.052,.096,.094)], half=True)

    chest = Shell('chest', 'chest', 720)
    # 胸のVから肩先に広がり、背では一枚の反った襟になる。
    chest.across([
        (0,    (-.228,1.326), (-.271,1.400), (-.240,1.484), (-.103,1.507), (.138,1.637), (.222,1.651), (.234,1.573), (.197,1.490), (.122,1.396)),
        (.064, (-.220,1.318), (-.265,1.411), (-.213,1.517), (-.107,1.543), (.136,1.639), (.220,1.654), (.231,1.574), (.193,1.485), (.111,1.372)),
        (.204, (-.169,1.358), (-.215,1.444), (-.159,1.569), (-.081,1.604), (.123,1.650), (.204,1.670), (.207,1.590), (.175,1.481), (.100,1.362)),
        (.333, (-.098,1.428), (-.149,1.508), (-.105,1.613), (-.044,1.646), (.093,1.670), (.182,1.693), (.166,1.614), (.120,1.501), (.053,1.417)),
        (.439, (-.060,1.561), (-.096,1.601), (-.060,1.662), (-.021,1.677), (.043,1.681), (.119,1.699), (.104,1.644), (.066,1.587), (.027,1.550)),
        (.531, (-.025,1.680), (-.032,1.685), (-.025,1.692), (-.015,1.695), (-.003,1.694), (.002,1.692), (.002,1.684), (-.002,1.678), (-.011,1.674)),
    ])
    chest.stack([(1.205,0,.019,.123,.119), (1.238,0,.023,.165,.146),
                 (1.376,0,.025,.233,.182), (1.467,0,.023,.247,.163)], half=True)
    waist = Shell('waist', 'spine', 244)
    waist.stack([(1.035,0,.018,.164,.129), (1.055,0,.018,.173,.137),
                 (1.128,0,.015,.124,.114), (1.197,0,.024,.140,.125),
                 (1.235,0,.018,.158,.137)], half=True)
    hip = Shell('hip', 'hips', 320)
    hip.stack([(.924,0,-.003,.014,.068), (.992,0,.011,.131,.133),
               (1.058,0,.017,.189,.152), (1.083,0,.017,.161,.134)], half=True)
    sweep(hip, [(.013,-.097,.934,.008,.011), (.081,-.103,1.007,.026,.036),
                (.179,-.039,1.052,.036,.075), (.234,.019,1.092,.009,.027)])
    return [neck, chest, waist, hip]


def folded_arms():
    # 内腕は外腕とは別に胸郭に固定。手首が相手のひじの手前に来るように組む。
    shoulder = Shell('shoulder', 'chest', 360)
    sweep(shoulder, [(.261,.013,1.528,.063,.068), (.301,.014,1.463,.095,.092),
                     (.304,-.031,1.377,.105,.093), (.303,-.108,1.314,.098,.086),
                     (.329,-.150,1.259,.057,.057)])
    socket = Part('elbow', voxel=.005, tris=188, bone='chest')
    socket.ball((.349,-.180,1.274), (.074,.081,.077), mat='joint', mirror=True)
    fold = Shell('fold', 'chest', 604, only=True)
    edge = [(1,0), (.74,.70), (.2,1), (-.55,.89), (-1,.34), (-.92,-.48), (-.24,-.92), (.60,-.72)]
    sweep(fold, [(-.344,-.163,1.257,.047,.055), (-.268,-.217,1.248,.102,.070),
                 (-.179,-.283,1.270,.100,.062), (-.026,-.300,1.326,.103,.064),
                 (.114,-.291,1.385,.089,.061), (.208,-.250,1.404,.077,.056),
                 (.274,-.194,1.419,.041,.033)], edge)
    sweep(fold, [(.342,-.166,1.257,.042,.039), (.276,-.208,1.227,.090,.073),
                 (.167,-.296,1.221,.111,.063), (.019,-.346,1.217,.104,.066),
                 (-.134,-.330,1.248,.090,.059), (-.230,-.299,1.288,.067,.051),
                 (-.283,-.256,1.309,.025,.026)], edge)
    claw = Shell('claw', 'chest', 280, only=True)
    sharp = [(1,0), (.16,1), (-1,0), (0,-.7)]
    for path in (
        [(.020,-.349,1.407), (.123,-.343,1.458), (.180,-.314,1.476), (.261,-.223,1.471)],
        [(.097,-.359,1.315), (.174,-.335,1.359), (.233,-.299,1.403), (.317,-.173,1.468)],
        [(-.043,-.395,1.298), (-.130,-.387,1.335), (-.196,-.352,1.349), (-.298,-.251,1.348)],
        [(-.108,-.393,1.211), (-.211,-.362,1.263), (-.278,-.307,1.301), (-.354,-.220,1.325)],
    ):
        sweep(claw, [(*p,w,d) for p,w,d in zip(path, [.002,.014,.024,.0015], [.002,.014,.023,.002])], sharp)
    return [shoulder, socket, fold, claw]


def legs():
    joint = Part('knee', voxel=.006, tris=280, bone='shin')
    joint.ball((.090,-.036,.565), (.069,.073,.071), mat='joint')
    joint.ball((.060,.032,.11), (.048,.052,.052), mat='joint')

    thigh = Shell('thigh', 'thigh', 520)
    thigh.stack([
        (1.031,.106,.018,.065,.072), (.982,.108,.017,.092,.094),
        (.905,.121,.010,.112,.125), (.809,.130,-.005,.121,.139),
        (.713,.115,-.019,.106,.117), (.626,.097,-.032,.085,.095),
        (.586,.095,-.035,.085,.091,-.012), (.575,.090,-.036,.078,.072,-.008),
    ])
    shin = Shell('shin', 'shin', 504)
    shin.stack([
        (.558,.090,-.036,.067,.071,-.010), (.543,.093,-.033,.083,.092,-.008),
        (.493,.089,-.029,.079,.097), (.467,.087,-.023,.077,.092),
        (.410,.080,-.005,.070,.088), (.320,.069,.015,.059,.071),
        (.204,.061,.029,.039,.051), (.151,.060,.033,.045,.057),
        (.119,.063,.033,.053,.075,-.010), (.113,.061,.033,.049,.067,-.010),
    ])
    foot = Shell('foot', 'foot', 624)
    foot.stack([(.123,.060,.031,.036,.047), (.079,.063,-.005,.051,.082),
                (.038,.072,-.020,.059,.093), (.008,.072,-.019,.058,.084)])
    for dx, dy in ((-.041,-.142), (.007,-.200), (.077,-.141), (.020,.115)):
        foot.stack([(.078,.067+dx*.43,dy*.42,.023,.027),
                    (.057,.067+dx*.65,dy*.69,.025,.039),
                    (.027,.067+dx*.84,dy*.86,.021,.035),
                    (.009,.067+dx,dy,.014,.023),
                    (.001,.067+dx*1.10,dy*1.14,.004,.006)], bevel=.14)
    return [joint, thigh, shin, foot]


def scythes():
    clav = Shell('clav', 'clav', 236)
    sweep(clav, [(.070,.125,1.528,.049,.054), (.148,.118,1.608,.048,.040),
                 (.245,.129,1.695,.042,.039), (.334,.151,1.774,.049,.046),
                 (.351,.147,1.795,.041,.042)])
    arm = Shell('arm', 'arm', 264)
    sweep(arm, [(.359,.148,1.781,.042,.042), (.396,.140,1.735,.051,.047),
                (.458,.134,1.646,.041,.038), (.530,.112,1.524,.041,.039),
                (.551,.106,1.484,.047,.045)])
    hinge = Part('hinge', voxel=.005, tris=256, bone='arm')
    hinge.ball((.355,.147,1.785), (.042,.044,.043), mat='joint', mirror=True)
    hinge.ball((.570,.105,1.450), (.054,.056,.054), mat='joint', mirror=True)

    # 刃の根元はひじを囲む環。外側は厚い甲、内側はえぐれて青い刃に続く。
    blade = Shell('blade', None, 864)
    blade.bones = ['fore', 'hand']
    shield = [(1,0), (.84,-.60), (.22,-1), (-.67,-.73), (-1,-.25),
              (-.92,.26), (-.56,.78), (.13,.97), (.73,.64)]
    blade.stack([
        (1.454,.577,.106,.070,.070,.050), (1.432,.583,.108,.076,.076,.044),
        (1.402,.594,.118,.064,.064,.033), (1.350,.617,.133,.082,.074,.017),
        (1.244,.669,.161,.111,.092), (1.079,.712,.201,.141,.111),
        (.926,.730,.226,.160,.124), (.806,.724,.247,.179,.131),
        (.703,.712,.260,.173,.121), (.602,.700,.267,.157,.110),
        (.528,.698,.259,.123,.098,.015), (.466,.695,.232,.073,.064,.030),
        (.414,.668,.216,.010,.013,.008),
    ], shape=shield, bevel=.12)
    tip = Shell('sickle', 'hand', 328)
    tip.stack([
        (.635,.710,.270,.069,.076), (.572,.710,.282,.103,.091),
        (.483,.692,.284,.099,.076), (.420,.672,.294,.089,.063),
        (.344,.629,.297,.061,.053,-.006), (.278,.568,.290,.041,.035,-.008),
        (.224,.510,.275,.023,.020,-.006), (.180,.433,.249,.004,.004,-.003),
    ], shape=[(1,0), (.38,-1), (-.34,-.78), (-1,0), (-.1,.82), (.45,.83)], bevel=.10)
    claw = Shell('talon', 'hand', 412)
    for offset in (0., .074):
        sweep(claw, [(.627,.213+offset,.713,.052,.043),
                     (.598,.211+offset,.643,.045,.037),
                     (.556,.204+offset,.593-offset*.20,.036,.028),
                     (.478+offset*.32,.188+offset,.559-offset*.55,.024,.018),
                     (.395+offset*.52,.172+offset,.568-offset*.57,.003,.003)],
              [(1,0), (.15,1), (-1,.26), (-.80,-.44), (.26,-.85)])
    return [clav, arm, hinge, blade, tip, claw]


def parts():
    return head() + torso() + folded_arms() + legs() + scythes()


def sheets():
    return []


def displace(part, P, N):
    return np.zeros(len(P))


def paint(part, P, N, C, noise):
    col = {k: np.array(v)/255 for k, v in PALETTE.items()}
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    nx, ny, nz = N.T
    nx = nx * np.sign(P[:, 0])

    def tint(name, strength):
        nonlocal C
        C = C + (col[name] - C) * np.clip(strength, 0, 1)[:, None]

    if part in ('joint', 'elbow', 'knee', 'hinge'):
        if part == 'joint':
            C[:] = col['joint']
        tint('shade', .45*ss(.34,.80,nz))
        return C

    # 殻の前面は青灰色、背は紫を帯びた墨色。光る縁と陰の面は別々に描く。
    front = ss(-.10,-.61,ny)
    back = ss(-.15,.29,ny)
    edge = ss(.58,.74,np.abs(nx))
    tint('shade', .65*edge + .75*ss(-.26,-.53,nz))
    tint('back', back)
    tint('deep', .84*back*ss(.13,-.24,nz))
    tint('rim', (.17+.30*back)*ss(.40,.80,nz))

    if part == 'face':
        tint('deep', .68*back)
        tint('joint', .68*back*ss(1.753,1.716,z-.36*x))
        tint('shade', .44*ss(.055,.135,y)*ss(1.84,1.88,z))
        tint('shade', ss(.27,-.22,ny))
        jaw = 1.648 + .42*x + 1.20*x*x
        tint('deep', ss(.002,-.015,z-jaw)*ss(-.48,-.83,nz))
        tint('black', ss(-.006,.006,z-jaw)*ss(.205,.163,x)*ss(-.111,-.170,y))
        # 目尻が立ち、下まぶた側にだけ赤い光が集まる。
        ex = [.093, .106, .127, .152, .168, .178, .183]
        lo = np.interp(x, ex, [1.703,1.707,1.716,1.733,1.751,1.779,1.810])
        hi = np.interp(x, ex, [1.703,1.714,1.740,1.779,1.806,1.825,1.810])
        eye = ss(.093,.101,x)*ss(.183,.178,x)*ss(-.120,-.165,y)
        eye *= ss(-.003,.003,z-lo) * ss(.004,-.002,z-hi)
        tint('ember', eye)
        tint('eye', eye*ss(.032,.006,z-lo)*ss(.177,.148,x))
    elif part == 'visor':
        tint('shade', ss(-.32,-.72,nz))
        tint('deep', ss(-.065,.09,y)*ss(-.27,.47,ny))
        tint('rim', .45*ss(1.870,1.858,z-.25*x*x)*front*ss(-.35,-.15,nz))
        tint('shade', .50*ss(-.240,.032,y)*ss(.44,.70,nz))
        tint('joint', .32*back*ss(.092,.145,y)*ss(1.930,1.863,z-.46*x))
    elif part == 'chest':
        tint('shade', .58*ss(.110,.009,x)*ss(1.404,1.532,z)*ss(-.145,-.235,y))
        # 背の反った襟。下端に肩甲部と同じVの影、その上に明るい面取り。
        ridge = 1.646 + .42*x*x
        strip = ss(.066,.123,y)*ss(.451,.383,x)
        scapula = z - (1.433 - .36*x)
        tint('deep', ss(1.520,1.497,z-.18*x)*ss(.045,.133,y))
        tint('joint', .78*ss(.014,.001,np.abs(scapula))*ss(.12,.181,y)*ss(.015,.087,x))
        tint('back', ss(-.160,-.146,z-ridge)*strip)
        tint('rim', .66*ss(-.091,-.047,z-ridge)*strip)
        tint('steel', .70*ss(-.024,-.002,z-ridge)*strip)
        tint('shade', .48*ss(.012,.003,np.abs(z-1.37-.41*x))*front)
        tint('rim', .61*ss(.014,.003,np.abs(x-.12-.60*(z-1.50))) *
             ss(1.476,1.507,z)*ss(1.565,1.533,z)*front)
    elif part in ('waist', 'hip'):
        tint('shade', .66*ss(.06,-.10,y))
        tint('deep', .79*ss(-.026,.08,y))
        if part == 'hip':
            tint('skin', ss(.065,.105,x)*ss(.998,1.045,z)*ss(-.035,-.081,y))
            tint('rim', .68*ss(-.15,-.02,y)*ss(1.03,1.08,z)*ss(.07,.18,x))
        else:
            tint('rim', .51*ss(.034,.005,x)*ss(1.139,1.098,z)*back)
            tint('joint', .66*ss(.013,.006,np.abs(z-1.15-.10*x))*back)
    elif part == 'fold':
        tint('shade', .64*ss(-.08,-.30,nz))
        # 爪の下の小さな落ち影と、甲の稜を走る細い反射。
        side = P[:, 0] > 0
        u = np.where(side, z-1.332-.44*x, z-1.235-.43*x)
        tint('shade', .78*ss(.044,.017,np.abs(u))*ss(.007,.13,x)*ss(.279,.170,x)*front)
        cross = np.where(side, z-1.543+.53*x, z-1.484+.80*x)
        tint('blue', .74*ss(.013,.002,np.abs(cross))*ss(.104,.159,x)*ss(.32,.256,x)*front)
    elif part == 'claw':
        tint('shade', ss(-.52,.07,ny))
        tint('blue', .85*ss(.18,-.53,ny))
        # 爪の曲がり目を白く残し、付け根と先端は地の青へ戻す。
        t = np.where(z > np.where(P[:, 0] > 0, 1.402, 1.285)+.32*(x-.16), .156, .244)
        tint('steel', (.51*ss(-.46,-.92,ny) + .52*ss(.16,.55,nz) +
                       .79*ss(.068,.014,np.abs(x-t)))*ss(.05,-.34,ny))
    elif part == 'clav':
        tint('joint', .62*back)
    elif part == 'arm':
        tint('shade', .94*ss(1.735,1.56,z)*ss(.6,-.12,ny))
        tint('rim', .42*ss(.42,.78,nx))
    elif part == 'blade':
        tint('shade', .86*ss(-.25,-.59,nx)*ss(1.310,.976,z))
        tint('deep', .62*ss(.24,-.38,nx)*back)
        tint('joint', .77*ss(1.433,1.464,z-.60*(x-.58)))
        tint('rim', .67*ss(.39,.65,nx)*back)
        tint('shade', .78*ss(.46,.72,nx)*ss(.93,.74,z)*ss(-.06,-.34,ny))
        # 外殻の曲率に沿って細く途切れる照り返し。
        line = np.interp(z,[1.005,1.157,1.296,1.362],[.656,.633,.608,.584])
        streak = ss(1.002,1.194,z)*ss(1.363,1.243,z)*ss(.012,.002,np.abs(x-line))
        tint('blue', .76*front*streak)
    elif part == 'sickle':
        tint('shade', ss(.306,-.50,ny))
        tint('deep', back)
        steel = ss(.59,.48,z)*ss(.28,-.32,ny)*ss(.24,-.08,nx)
        tint('blue', steel)
        tint('steel', .12*steel*ss(-.82,-.39,nx))
        tint('shade', .82*ss(.27,.18,z))
    elif part == 'talon':
        tint('joint', ss(.492,.583,x))
        tint('blue', .88*ss(.546,.478,x)*ss(.23,-.48,ny))
        tint('shade', .87*ss(.489,.417,x))
    elif part == 'thigh':
        tint('deep', .73*ss(.901,.830,z+.32*(x-.119))*back)
        tint('back', .58*ss(.013,.026,z-.52*x-.739)*back)
        tint('rim', .55*ss(.30,.68,nx)*ss(.64,.77,z)*back)
        tint('shade', .43*ss(.764,.927,z)*ss(.184,.122,x)*front)
        line = ss(.012,.001,np.abs(x-.145-.12*(z-.902)))
        tint('rim', line*ss(.833,.905,z)*ss(.98,.93,z)*front)
        tint('steel', .66*ss(1,.32,np.hypot((x-.102)/.024,(z-.613)/.014))*front)
    elif part == 'shin':
        t = z+.32*(x-.090)
        tint('shade', .69*ss(.506,.516,t)*ss(.540,.530,t))
        tint('rim', .42*ss(.011,.002,np.abs(t-.543)))
        tint('shade', .67*ss(-.36,-.63,nx)*front)
        tint('deep', .76*ss(.2,-.15,nx)*ss(.140,.280,z)*back)
        tint('rim', .46*ss(.22,.72,nx)*back)
        line = ss(.013,.002,np.abs(x-.095-.28*(z-.48)))
        tint('rim', .85*line*ss(.318,.466,z)*ss(.50,.475,z)*front)
    elif part == 'foot':
        tint('shade', .58*ss(.088,.031,z))
        tint('blue', .80*ss(.044,.011,z)*ss(-.078,-.145,y))
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'claw': .47, 'talon': .64, 'sickle': .62, 'blade': .74, 'visor': .84, 'face': .9}.get(part, .74)

    def surface(q):
        n = len(q)
        return np.zeros(n), np.ones(n), np.full(n, .5), np.full(n, rough)
    return surface
