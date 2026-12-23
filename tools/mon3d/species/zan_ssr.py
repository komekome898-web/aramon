"""疾風・ザン。三本角の青い忍び。胸の前に組んだ小手と、風に返る二筋の首巻き。"""
import numpy as np
from sculpt import Part, smoothstep as ss
from zan import Shell, sweep

NAME = 'zan_ssr'
MOTION = 'ninja'
CRISP = True
EXTRA = {'glow': .37, 'dim': .56, 'bound': 1.55}
SHADE = (.38, .36, .43)
PALETTE = {
    'skin': (95, 124, 159), 'slate': (54, 74, 102), 'ice': (151, 174, 194),
    'navy': (41, 71, 128), 'fold': (15, 30, 65), 'blue': (63, 96, 153),
    'mask': (31, 63, 124), 'white': (227, 224, 222), 'inner': (69, 49, 67),
    'red': (191, 47, 46), 'wine': (82, 16, 20), 'silk': (226, 62, 57),
    'hide': (181, 58, 48), 'thread': (229, 137, 81), 'wrap': (93, 69, 81),
    'green': (50, 124, 62), 'leaf': (96, 176, 99), 'pine': (16, 62, 35),
    'black': (55, 55, 58), 'ink': (14, 15, 21), 'ash': (101, 102, 106),
    'steel': (155, 153, 155), 'gold': (201, 154, 82), 'gleam': (251, 220, 149),
    'brass': (112, 72, 33), 'hilt': (72, 45, 31), 'saya': (27, 25, 29),
    'straw': (182, 134, 78), 'rope': (219, 178, 113),
}
BONES = {
    'hips': (None, (0, .02, .956), (0, .02, 1.112)),
    'spine': ('hips', (0, .02, 1.112), (0, .02, 1.259)),
    'chest': ('spine', (0, .02, 1.259), (0, .01, 1.485)),
    'neck': ('chest', (0, .01, 1.485), (0, 0, 1.559)),
    'head': ('neck', (0, 0, 1.559), (0, 0, 1.846)),
    'thighL': ('hips', (.112, .018, .956), (.206, -.035, .545)),
    'shinL': ('thighL', (.206, -.035, .545), (.284, .034, .142)),
    'footL': ('shinL', (.284, .034, .142), (.392, -.124, .044)),
    # 腕組みをほどくときも小手の芯が曲がらないよう、袖の中で肩を回し、
    # 前後に重なる左右の肘の中間を前腕の支点にする。
    'clavL': ('chest', (.072, .01, 1.463), (.193, -.018, 1.432)),
    'armL': ('clavL', (.193, -.018, 1.432), (.201, -.18, 1.244)),
    'foreL': ('armL', (.201, -.18, 1.244), (-.13, -.251, 1.359)),
    'handL': ('foreL', (-.13, -.251, 1.359), (-.217, -.224, 1.349)),
    'cape1': ('chest', (-.14, .110, 1.520), (-.405, .245, 1.230)),
    'cape2': ('cape1', (-.405, .245, 1.230), (-.424, .340, .822)),
    'hair1': ('head', (0, .165, 1.811), (0, .234, 1.622)),
}
BONE_R = {'hips': .13, 'spine': .14, 'chest': .18, 'neck': .10, 'head': .16,
          'thigh': .115, 'shin': .088, 'foot': .074, 'clav': .048,
          'arm': .047, 'fore': .048, 'hand': .038,
          'hair1': .123, 'cape1': .26, 'cape2': .26}
TEXEL = {'face': 2.08, 'band': 1.25, 'plate': 3.2, 'mask': 1.4, 'fringe': 1.4,
         'locks': 1.18, 'obi': 1.14, 'tie': 1.05, 'swords': 1.34,
         'near': 1.55, 'far': 1.4, 'gaiter': 1.34, 'tabi': 1.25,
         'scarf': 1.15, 'tails': .84, 'coat': 1., 'hakama': 1.05}


def shell(name, bones, tris, only=False):
    p = Shell(name, bones if isinstance(bones, str) else None, tris, only=only)
    if p.bone is None:
        p.bones = bones
    return p


def lift(y):
    """正面に向かって鉢金を少し持ち上げ、目もとを開ける。"""
    return .018*ss(-.025,-.174,y)


# 大きな前髪は左へ払い、鉢金の下に短い三房をのぞかせる。
# 各行は芯の xyz と、芯に直交する方向の幅・厚み。
FRINGE = [
    [(.024,-.126,1.813,.027,.028), (.007,-.168,1.869,.046,.037),
     (-.069,-.135,1.891,.032,.029), (-.160,-.096,1.910,.002,.003)],
    [(.042,-.141,1.811,.026,.027), (.027,-.165,1.872,.041,.037),
     (-.041,-.134,1.931,.026,.023), (-.084,-.087,1.992,.002,.002)],
    [(.052,-.156,1.806,.024,.023), (.065,-.163,1.851,.028,.026),
     (.062,-.131,1.937,.002,.003)],
    [(.031,-.144,1.807,.028,.032), (-.021,-.185,1.848,.047,.042),
     (-.091,-.200,1.817,.042,.036), (-.127,-.195,1.765,.028,.023),
     (-.145,-.180,1.699,.002,.002)],
    [(.023,-.171,1.806,.024,.029), (.018,-.202,1.843,.027,.019),
     (.011,-.187,1.892,.002,.002)],
    [(-.035,-.154,1.747,.019,.018), (-.038,-.171,1.712,.015,.012),
     (-.021,-.177,1.686,.002,.002)],
    [(.018,-.15,1.747,.023,.017), (.025,-.169,1.704,.016,.014),
     (.042,-.170,1.689,.002,.002)],
    [(-.010,-.159,1.744,.025,.018), (-.009,-.187,1.701,.023,.013),
     (.019,-.181,1.665,.002,.003)],
]
LOCKS = [
    [(0,.145,1.797,.033,.034), (.031,.188,1.847,.040,.033),
     (.062,.193,1.877,.005,.004)],
    [(.019,.174,1.802,.033,.032), (-.024,.212,1.827,.038,.030),
     (-.080,.213,1.811,.003,.004)],
    [(.042,.157,1.788,.024,.029), (.063,.199,1.738,.029,.022),
     (.061,.206,1.661,.003,.003)],
    [(-.034,.169,1.791,.030,.024), (-.060,.213,1.725,.026,.029),
     (-.079,.212,1.665,.003,.003)],
    [(.003,.167,1.788,.036,.029), (.006,.226,1.712,.042,.036),
     (-.011,.224,1.655,.034,.027), (-.038,.238,1.592,.003,.002)],
    [(.017,.189,1.813,.021,.030), (.002,.255,1.765,.040,.026),
     (-.032,.268,1.693,.002,.003)],
]


def head():
    # 角は頭と同じ外皮でつなぎ、側面からも三本の根元に厚みを持たせる。
    # 中央の角の先端を潰さないよう、頭部は正中で分割しない。
    h = Part('face', voxel=.0038, tris=710, bone='head', only=True)
    h.ball((0, .004, 1.743), (.167, .174, .151))
    h.ball((0, -.014, 1.661), (.151, .152, .124), k=.049)
    h.chain([(0,.013,1.825,.085), (0,.012,1.90,.056), (0,.016,2.008,.023),
             (0,.022,2.062,.004)], n=3, k=.014)
    h.chain([(.083,.006,1.795,.074), (.136,.011,1.847,.062),
             (.199,.022,1.931,.034), (.246,.038,1.999,.004)], n=3, k=.011, mirror=True)
    b = shell('band', 'head', 204)
    b.stack([(1.719,0,.003,.166,.173), (1.725,0,.003,.180,.182),
             (1.748,0,.003,.181,.185), (1.757,0,.003,.176,.182),
             (1.783,0,.003,.186,.185), (1.798,0,.003,.183,.176)],
            half=True, bevel=.30)
    # 銀板の縁を丸め、こめかみに沿って曲げる。表の紋は左右非対称。
    p = shell('plate', 'head', 174, only=True)
    plate = []
    for x, w in [(-.103,.020),(-.100,.029),(-.087,.035),(0,.036),
                 (.087,.035),(.100,.029),(.103,.020)]:
        y = -.198 + 2.77*x*x
        plate.append([(x,y+dy,1.760+w*dz) for dy,dz in
                      ((.024,-.85),(.005,-1),(0,-.84),(0,.84),(.005,1),(.024,.85))])
    p.loft(plate, bevel=.20)
    m = shell('mask', 'head', 266)
    rings = []
    for z, w, d, rise in [(1.505,.048,.065,.029), (1.54,.102,.123,.034),
                          (1.582,.143,.167,.021), (1.612,.156,.181,.026),
                          (1.627,.164,.181,.032), (1.636,.165,.180,.035),
                          (1.635,.153,.157,.032)]:
        row = []
        for a in np.linspace(0, np.pi, 17):
            u, v = np.sin(a), np.cos(a)
            nose = max(0., v)**22
            back = max(0., -v)
            row.append((w*u*(1-.19*back), -.006-d*(v+.55*back)-.015*nose,
                        z+rise*(u**4+.87*nose)-.037*back))
        rings.append(row)
    m.loft(rings, half=True, bevel=.27)
    f = shell('fringe', 'head', 544, True)
    r = shell('locks', ['head', 'hair1'], 388, True)
    for path in FRINGE:
        sweep(f, path, bevel=.24)
    for path in LOCKS:
        sweep(r, path, bevel=.23)
    for part in (b,p,f,m):
        for vertices,_ in part.pieces:
            vertices[:,2] += lift(vertices[:,1])*(.65 if part is m else 1.)
    return [h, b, p, m, f, r]


def clothing():
    # 脇を絞った胴着。袖口の布は肩の前後に渡るアーチ状。
    coat = shell('coat', ['spine', 'chest', 'hips'], 602, True)
    coat.stack([(1.083,0,.013,.153,.111), (1.136,0,.012,.160,.122),
                (1.165,0,.011,.187,.141), (1.218,0,.011,.176,.129),
                (1.319,0,.006,.193,.151), (1.404,0,.008,.215,.154),
                (1.471,0,.011,.200,.123), (1.513,0,.015,.123,.095)], bevel=.29)
    for side in (-1, 1):
        coat.across([
            (side*.075, (-.119,1.341),(-.143,1.424),(-.102,1.501),(.013,1.529),
                        (.118,1.494),(.153,1.400),(.125,1.318),(.086,1.390),(-.068,1.395)),
            (side*.154, (-.089,1.299),(-.119,1.408),(-.090,1.506),(.011,1.528),
                        (.117,1.492),(.125,1.390),(.096,1.286),(.050,1.375),(-.055,1.378)),
            (side*.205, (-.094,1.343),(-.115,1.431),(-.079,1.506),(.004,1.523),
                        (.103,1.497),(.110,1.414),(.088,1.341),(.057,1.420),(-.053,1.425)),
            (side*.271, (-.063,1.458),(-.066,1.487),(-.051,1.509),(.004,1.516),
                        (.069,1.501),(.074,1.470),(.065,1.443),(.044,1.477),(-.042,1.483)),
            (side*.289, (-.024,1.492),(-.028,1.498),(-.023,1.504),(.008,1.508),
                        (.031,1.502),(.036,1.493),(.032,1.484),(.022,1.491),(-.020,1.495)),
        ], bevel=.29)

    c = shell('scarf', ['chest', 'neck'], 416, True)
    rings = []
    # 前の深い垂れ、背の重なり。各段で布の流れを変える。
    for z,w,d,rise,tilt in [
            (1.441,.172,.139,.065,-.008), (1.444,.197,.174,.075,-.007),
            (1.461,.201,.180,.078,-.004), (1.478,.193,.167,.075,.009),
            (1.496,.19,.18,.076,.015), (1.522,.188,.186,.060,.010),
            (1.538,.17,.173,.061,-.004), (1.552,.169,.179,.049,-.009),
            (1.564,.157,.160,.037,-.007), (1.568,.139,.149,.034,0)]:
        row = []
        for a in np.arange(32)*np.pi/16:
            u,v = np.sin(a),np.cos(a)
            row.append((w*u, .009-d*v, z+rise*abs(u)**1.5+.044*max(0,-v)**2+tilt*u-.011*max(0,v)))
        rings.append(row)
    c.loft(rings, bevel=.27)

    # 両端を少しねじり、裏地が返って見えるようにする。
    tail = shell('tails', ['cape1','cape2'], 568, True)
    for path in TAILS:
        rows = []
        axes = np.gradient(np.array(path)[:, :3], axis=0)
        for (x,y,z,w,twist),axis in zip(path, axes):
            axis /= np.linalg.norm(axis)
            right = np.cross(axis, [0,1,0])
            right /= np.linalg.norm(right)
            up = np.cross(right,axis)
            a = np.deg2rad(twist)
            side = right*np.cos(a) + up*np.sin(a)
            depth = up*np.cos(a) - right*np.sin(a)
            rows.append([np.array([x,y,z]) + side*w*u + depth*(min(w,.010)*v+w*u*u*.25)
                         for u,v in [(-1,0),(-.86,1),(-.33,1.1),(.40,1),(.91,.8),
                                     (1,0),(.88,-.8),(.23,-1),(-.4,-1),(-.85,-.9)]])
        tail.loft(rows, bevel=.20)
    return [coat, c, tail]


TAILS = [
    [(-.097,.102,1.550,.027,0), (-.191,.153,1.488,.037,5),
     (-.328,.203,1.400,.043,8), (-.420,.252,1.292,.048,16),
     (-.479,.290,1.142,.069,27), (-.483,.316,1.014,.088,29),
     (-.459,.344,.938,.080,51), (-.439,.355,.879,.041,74),
     (-.415,.342,.815,.002,98)],
    [(-.105,.115,1.538,.025,5), (-.192,.175,1.470,.037,-6),
     (-.315,.253,1.354,.043,-18), (-.368,.309,1.228,.051,-29),
     (-.347,.341,1.124,.066,-15), (-.309,.375,1.011,.066,8),
     (-.278,.391,.897,.050,23), (-.315,.411,.774,.002,38)],
]


def sash():
    o = shell('obi','hips',196)
    o.stack([(1.068,0,.013,.160,.135), (1.076,0,.013,.174,.145),
             (1.105,0,.013,.174,.147), (1.134,0,.013,.178,.144),
             (1.142,0,.013,.161,.132)], half=True, bevel=.24)
    t = shell('tie','hips',326)
    for s in (-1,1):
        t.stack([(1.068,0,.015+s*.149,.023,.026), (1.087,0,.015+s*.153,.040,.034),
                 (1.124,0,.015+s*.151,.040,.034), (1.137,0,.015+s*.145,.028,.031)],
                half=True)
        t.stack([(1.105,.024,.014+s*.156,.017,.016), (1.044,.043,.014+s*.174,.024,.016),
                 (.965,.058,.014+s*.172,.028,.015), (.886,.068,.014+s*.178,.031,.012,.016)],
                shape=[(-1,0),(-.88,-.76),(0,-1),(.90,-.83),(1,0),(.85,.87),(0,1),(-.85,.65)])
    return [o,t]


# ひじの奥行・高さ、小手の奥行、手の高さと前後差、留め金の位置。
# 刺繍と留め金にも同じ基準点を使う。
ARMS = {
    'near': (-.205,1.239,-.300,1.346, .013,.036),
    'far':  (-.154,1.240,-.196,1.361,-.052,.091),
}


def arms():
    # 胸を横切った手に反対の手のウェイトが入らないよう、片腕ずつ彫る。
    out = []
    for name, (depth,level,y,z,offset,_) in ARMS.items():
        # 肘の丸みは上腕と小手の両方に持たせ、大きく回しても潰れないようにする。
        only = True if name == 'near' else 'R'
        p = shell(name, ['clav','arm'], 160, only)
        sweep(p, [(.191,.015,1.483,.039,.047), (.189,-.010,1.431,.059,.063),
                  (.193,-.039,1.382,.058,.059), (.210,-.069,1.340,.054,.055),
                  (.213,depth+.025,level+.043,.060,.057),
                  (.201,depth,level,.058,.056), (.199,depth,level-.036,.040,.041),
                  (.198,depth,level-.050,.014,.015)])
        out.append(p)
        p = shell(name, ['fore','hand'], 432, only)
        hand = y+offset
        sweep(p, [(.240,-.180,level,.019,.018), (.222,-.180,level,.044,.043),
                  (.200,depth-.004,level,.054,.052),
                  (.158,y+.030,level+.014,.057,.053), (.102,y+.006,level+.03,.052,.048),
                  (.006,y,level+.066,.047,.044), (-.126,hand+.016,z+.014,.040,.038),
                  (-.166,hand+.026,z+.019,.046,.039), (-.194,hand+.050,z+.011,.040,.029)])
        sweep(p, [(.163,y+.03,level+.013,.059,.056), (.151,y+.019,level+.015,.068,.059),
                  (.124,y+.009,level+.021,.065,.058), (.038,y,level+.051,.052,.051),
                  (.015,y,level+.059,.053,.051), (-.032,y,level+.080,.055,.049),
                  (-.115,hand+.011,z+.014,.056,.047), (-.132,hand+.015,z+.017,.052,.043)])
        for i in range(4):
            h = z+.053-i*.024
            x = -.228 - (.010 if i in (1,2) else 0)
            sweep(p, [(-.162,hand+.012,h,.014,.018), (-.202,hand+.024,h+.001,.014,.017),
                      (x,hand+.046,h-.009,.013,.013), (x-.009,hand+.076,h-.019,.007,.009)])
        out.append(p)
    return out


class TrouserLeg:
    """膝に布がたまる袴。断面の高さを傾けて斜めのひだを作る。"""
    def bounds(self):
        return np.array([-.04,-.23,.455]), np.array([.38,.24,1.136])

    def dist(self,x,y,z):
        h = z - ss(.82,.60,z)*(.27*(x-.205) + .015*np.sin(25*(x-.22)+y*10))
        zs = [.492,.51,.547,.572,.595,.620,.66,.73,.82,.93,1.05,1.119]
        cx = np.interp(z,zs,[.199,.199,.197,.196,.194,.193,.190,.174,.152,.127,.10,.09])
        cy = np.interp(z,zs,[-.038,-.035,-.031,-.026,-.018,-.018,-.018,-.013,-.001,.01,.015,.015])
        w = np.interp(h,zs,[.079,.101,.130,.134,.125,.137,.141,.136,.135,.127,.094,.064])
        d = np.interp(h,zs,[.084,.104,.134,.137,.118,.141,.150,.154,.159,.162,.138,.113])
        rho = np.sqrt(((x-cx)/w)**2+((y-cy)/d)**2)
        return np.maximum((rho-1)*w, np.maximum(.515-z-.13*(x-.205),z-1.095))


ANKLE = np.array([.284,.034])
TOE = .602


def legs():
    a = Part('hakama',voxel=.0056,tris=1112,soft=.003)
    a.bones = ['thigh','hips']
    a.ball((0,.015,.994),(.208,.165,.166))
    a.add(TrouserLeg(),mirror=True,k=.044)
    s = shell('gaiter', 'shin', 652)
    s.stack([(.124,.273,.034,.054,.057), (.170,.270,.031,.067,.068),
             (.225,.26,.023,.066,.071,.004), (.263,.252,.011,.065,.076,.007),
             (.374,.230,-.001,.091,.094,.012), (.438,.221,-.016,.096,.098,.014),
             (.50,.213,-.029,.091,.092,.011), (.568,.205,-.033,.082,.084)], bevel=.28)
    # 赤革のすね当て。すねの曲面に合わせた縁と中央の稜。
    rows = []
    for z,cx,cy,w,d in [(.200,.269,.029,.061,.081), (.224,.263,.024,.062,.084),
                         (.27,.252,.012,.061,.091), (.375,.23,-.001,.079,.112),
                         (.463,.22,-.014,.084,.115), (.501,.215,-.023,.083,.111),
                         (.518,.213,-.030,.071,.107)]:
        row = []
        for u,v in [(-1,.59),(-.87,.73),(-.49,.927),(0,1),(.49,.927),(.87,.73),
                    (1,.59),(.86,.36),(0,.60),(-.86,.36)]:
            row.append((cx+w*u+.007, cy-d*v, z+.014*u+.014*(1-u*u)*ss(.31,.20,z)))
        rows.append(row)
    s.loft(rows, bevel=.22)
    for vertices,_ in s.pieces:
        vertices[:,0] += .012*ss(.51,.155,vertices[:,2])
    tabi = shell('tabi','foot', 684)
    # 足袋と草履を一緒に外へ振る。つま先だけ二つに分ける。
    tabi.stack([(.003,0,-.066,.086,.153), (.014,0,-.066,.097,.159),
                (.032,0,-.066,.096,.157), (.039,0,-.065,.085,.148)],bevel=.28)
    tabi.stack([(.028,0,-.060,.087,.145),(.061,0,-.052,.087,.135),
                (.093,0,-.040,.080,.118),(.134,0,-.012,.068,.087),
                (.170,0,-.001,.055,.059)],bevel=.3)
    for x,w,y in [(-.045,.039,-.173),(.030,.053,-.165)]:
        tabi.stack([(.034,x,y,w*.85,.039),(.055,x,y,w,.045),
                    (.075,x,y+.005,w*.92,.041),(.090,x,y+.016,w*.61,.033)])
    for side in (-1,1):
        sweep(tabi, [(-.009,-.208,.037,.010,.012), (-.009,-.189,.084,.013,.013),
                     (.038*side,-.164,.099,.013,.012), (.073*side,-.139,.079,.012,.012),
                     (.089*side,-.132,.035,.010,.011)])
        sweep(tabi, [(.083*side,-.081,.036,.010,.010),(.069*side,-.033,.109,.011,.011),
                     (.053*side,.026,.132,.011,.010),(.067*side,.060,.029,.010,.010)])
    cs,sn = np.cos(TOE),np.sin(TOE)
    for v,_ in tabi.pieces:
        v[:,:2] = v[:,:2] @ [[cs,sn],[-sn,cs]] + ANKLE
    return [a,s,tabi]


# 刀身方向の軸。長い鞘は外腿の横を通し、短い方は腰の後ろに差す。
BLADES = [
    ((.128,-.139,1.127),(.509,.090,.631),.206),
    ((.176,.063,1.111),(.044,.124,.989),.282),
]


def blade_frame(g,e):
    axis = np.subtract(e,g)
    length = np.linalg.norm(axis)
    axis /= length
    u = np.cross(axis,[0,1,0])
    u /= np.linalg.norm(u)
    return axis, u, np.cross(axis, u), length


def swords():
    p = shell('swords','hips',566,True)
    for g,e,h in BLADES:
        axis,u,v,length = blade_frame(g,e)
        rings = []
        for d,w in [(-h,.023),(-h+.004,.027),(-h+.027,.026),(-h+.032,.023),
                    (-.023,.023),(-.017,.027),(-.012,.048),(-.007,.054),
                    (.005,.054),(.010,.032),(.035,.031),(.070,.030),
                    (.078,.026),(length-.044,.021),(length-.038,.023),
                    (length-.005,.023),(length,.018)]:
            rings.append([(w*np.cos(a),w*np.sin(a)*.88,d) for a in np.arange(12)*np.pi/6])
        # 鞘の軸と平行に補間してから腰に回す。長い直線部の断面を保つ。
        p.loft(rings,bevel=.28)
        vertices = p.pieces[-1][0]
        vertices[:] = g + vertices @ np.array([u,v,axis])
    return [p]


def parts():
    return head() + clothing() + sash() + arms() + legs() + swords()


def sheets():
    return []


def bell(t, w):
    return np.exp(-(t/w)**2)


def line(t, w, blur=.0016):
    return ss(w+blur, w-blur, np.abs(t))


def crease(t, w):
    return bell(t-.85*w,1.45*w) - 1.38*bell(t+.42*w,.67*w)


def folds(part, P):
    x,y,z = P.T
    a = np.abs(x)
    if part == 'hakama':
        # 腰から股、内腿から膝外側に向かう張りじわ。
        front = ss(.01,-.08,y)
        sides = ss(.035,.13,np.abs(y))
        t = z - .624 - .27*(a-.2) - .015*np.sin((a-.22)*25+y*10)
        waist = ss(.875,1.058,z)
        return (.49*crease(t-.008,.019)*ss(.75,.62,z)
                + .47*crease(t+.066,.016)*ss(.75,.62,z)
                + .88*crease(z-.851+.89*a,.016)*bell(a-.092,.100)*sides
                + .39*crease(z-.772+1.16*a,.014)*bell(a-.080,.068)*front
                + .54*crease(a-.169+.31*(z-.91),.013)*waist*sides
                + .32*crease(a-.109+.22*(z-.92),.014)*waist*sides
                + .52*crease(a-.250+.43*(z-.83),.014)*bell(z-.74,.144)*front
                - .58*bell(a,.021))
    if part == 'coat':
        t = z - (1.216 - .32*x + 1.44*x*x)
        return (.95*crease(t,.015)*ss(.02,.100,y)*bell(x+.04,.16)
                + .65*crease(z-1.155+.12*x-1.10*x*x,.012)*ss(.02,-.080,y)
                + .62*crease(z-1.145-.10*x,.013)*ss(.02,.080,y)
                + .70*crease(a-.168-.18*(z-1.374),.013)*bell(z-1.419,.10)
                + .42*crease(a-.137-.31*(z-1.422),.010)*bell(z-1.432,.08))
    if part == 'scarf':
        v = np.arctan2(x, .007-y)
        q = z-.073*np.abs(np.sin(v))**1.5-.037*np.maximum(0.,-np.cos(v))**2
        return (.75*crease(q-1.469-.011*np.sin(2*v),.012)
                + .7*crease(q-1.522-.015*np.sin(2*v+.4),.014)
                - .58*bell(q-1.442,.008))
    if part == 'mask':
        u = z-.65*lift(y)-.027*(a/.15)**3-.023*bell(x,.04)
        return .64*crease(u-1.605,.008)+.57*crease(u-1.576,.009)
    return np.zeros(len(P))


def displace(part, P, N):
    scale = {'hakama': .010, 'coat': .008, 'scarf': .005, 'mask': .0026}.get(part)
    if scale:
        return scale*folds(part,P)
    if part == 'face':
        x,y,z = P.T
        z = z-lift(y)
        return (.005*bell(z-(1.614+.87*np.abs(x)),.014) - .005*bell(z-1.68,.032))*ss(-.025,-.110,y)
    return np.zeros(len(P))


def threads(P, paths):
    """各毛束の芯に沿って繊維の方向を変える。"""
    if paths is FRINGE:
        P = P.copy()
        P[:,2] -= lift(P[:,1])
    best = np.full(len(P), 1.e5)
    across, along = np.zeros((2,len(P)))
    for i, path in enumerate(paths):
        dist = 0.
        for a,b in zip(np.array(path)[:-1],np.array(path)[1:]):
            d = b[:3]-a[:3]
            length = np.linalg.norm(d)
            axis = d/length
            side = np.cross(axis,[0.,-1.,0.])
            side /= np.linalg.norm(side)
            p = P-a[:3]
            s = np.clip(np.sum(p*axis, axis=1)/length,0,1)
            delta = p-s[:,None]*d
            radius = a[3]+(b[3]-a[3])*s
            u = np.sum(delta*side,axis=1)
            score = np.linalg.norm(delta,axis=1) - .82*radius
            m = score < best
            best[m] = score[m]
            across[m] = (u/(radius+.030))[m]
            along[m] = (dist+s*length+.07*i)[m]
            dist += length
    return across, along


def metal_clasp(C, u, v, width, height):
    a = np.abs(u)-width+.008
    b = np.abs(v)-height+.008
    d = np.hypot(np.maximum(a,0),np.maximum(b,0))+np.minimum(np.maximum(a,b),0)-.008
    C = mix(C,'ink',ss(.008,.003,d))
    C = mix(C,'ash',ss(.002,-.009,d)*.40)
    C = mix(C,'gold',line(d,.005))
    C = mix(C,'gleam',line(d,.003)*ss(-.006,.012,v-u*.45))
    return mix(C,'gold',line(v,.0026)*ss(-.007,.002,u)*ss(width+.006,width,u))


COL = {k: np.array(v)/255 for k,v in PALETTE.items()}


def mix(a,b,t):
    if isinstance(b,str):
        b = COL[b]
    return a+(b-a)*np.clip(t,0.,1.)[...,None]


def eyes(P, C):
    x,y,z = P.T
    # 上まぶたは斜めに切り、下の弧の内側に赤い虹彩と縦長の瞳孔を描く。
    u = (x-.081)/.048
    v = (z-1.691-.33*(x-.088))/.048
    lid = z - (1.645+1.035*(x-.038)-1.08*(x-.10)**2)
    eye = np.maximum(np.hypot(u,v)-1, lid/.045)
    front = ss(-.042,-.085,y)
    C = mix(C,'slate',.70*front*bell(eye,.194))
    C = mix(C,'ink',ss(.105,.012,eye)*front)
    region = ss(.014,-.067,eye)*front
    C = mix(C,np.array([.99,.99,1.]),region)
    C = mix(C,'ice',.62*region*ss(-.027,-.002,lid))
    u,v = (x-.078-.10*(z-1.68))/.027, (z-1.676)/.034
    iris = np.hypot(u,v)
    C = mix(C,np.array([.205,.017,.028]),region*ss(1.08,.98,iris))
    red = np.column_stack([.59+.41*ss(.2,-.60,v),.045+.175*ss(.1,-.6,v),
                           .061+.081*ss(.3,-.66,v)])
    C = mix(C,red,region*ss(.91,.75,iris))
    C = mix(C,'ink',region*ss(1,.74,np.hypot((u+.08)/.345,(v+.012)/.68)))
    C = mix(C,'ink',.38*region*ss(-.013,.000,lid))
    shine = np.hypot((u-.59)/.23,(v-.02)/.18)
    return mix(C,np.ones(3),ss(1.20,.51,shine)*region)


def plate(P,C):
    x,y,z = P.T
    a = np.abs(x)
    h = z-1.760
    C = mix(C,'white',.82*bell(x+.042,.027)+.40*bell(x-.052,.009))
    C = mix(C,'ash',.65*ss(.029,.036,np.abs(h))+.29*ss(.063,.101,a))
    C = mix(C,'white',line(h-.029,.0016)*.85)
    # 二つ巴。向かい合う小さな渦と地金の抜き。
    for sign in (-1,1):
        u,v = sign*x,sign*h
        swirl = np.hypot(u-.013,v-.010)
        ink = swirl-.014
        for dx,dz,width in [(.020,.009,.012),(.024,.006,.010),(.027,.001,.0076),
                            (.028,-.006,.0058),(.027,-.012,.004),(.025,-.017,.003),
                            (.022,-.021,.0015),(.004,.003,.006)]:
            ink = np.minimum(ink, np.hypot(u-dx,v-dz)-width)
        C = mix(C,'black',ss(.001,-.001,ink))
        C = mix(C,'steel',ss(.006,.003,swirl))
    for offset in [-.021,0,.021]:
        d = np.hypot(a-.090,h-offset)
        C = mix(C,'ash',ss(.006,.004,d))
        C = mix(C,'white',ss(.004,.002,np.hypot(a-.09,h-.0018-offset)))
    return C


def lacquer(C,u,v,border,buckle):
    C = mix(C,'hide',.85)
    C = mix(C,'wine',.82*ss(.012,.002,border))
    C = mix(C,'silk',.63*line(border-.007,.002))
    C = mix(C,'wine',.68*line(border-.014,.0028))
    C = mix(C,'thread',.86*line(border-.014,.0018)*ss(-.25,.35,np.cos((v+u)*515)))
    C = mix(C,'ink',ss(.024,.021,np.abs(buckle)))
    C = mix(C,'black',ss(.018,.016,np.abs(buckle)))
    C = mix(C,'ash',.5*line(np.abs(buckle)-.014,.002))
    return C


def paint(part,P,N,C,noise):
    x,y,z = P.T
    a = np.abs(x)
    nx,ny,nz = N.T
    if part in ('face','band','plate'):
        P = P.copy()
        P[:,2] -= lift(y)
        z = P[:,2]
    front = ss(.01,-.08,y)
    back = ss(.02,.14,y)
    def base(name):
        return np.broadcast_to(COL[name],C.shape).copy()

    if part == 'face':
        C = mix(C,'slate',.62*ss(.14,-.62,nz)+.46*ss(.06,.16,a)*front)
        C = mix(C,'ice',.19*bell(nx+.30,.35)*ss(-.17,.4,nz)+.38*ss(.43,.05,np.abs(ny)))
        C = mix(C,'slate',.5*ss(1.67,1.717,z)*ss(1.745,1.70,z))
        C = mix(C,'ice',.33*back)
        # 頬に密着した布は、厚みのある前側の覆面から襟の中へ連続させる。
        side = np.maximum(y+.009, 0.)
        border = z - (1.673 - .26*side - 6.8*side**2)
        wrap = ss(-.064,-.031,y)*ss(.002,-.002,border)
        fabric = mix(base('mask'),'fold',.55*ss(1.653,1.557,z))
        fabric = mix(fabric,'blue',.31*line(border+.004,.0025))
        C = mix(C,fabric,wrap)
        P[:,0] = a
        return eyes(P,C)
    if part == 'plate':
        return plate(P,base('steel'))
    if part == 'band':
        C = mix(base('black'),'ink',.63*bell(z-1.755-.007*ny,.006)+.58*front)
        return mix(C,'ash',.55*ss(.02,.48,nz))
    if part in ('fringe','locks'):
        u,v = threads(P,FRINGE if part=='fringe' else LOCKS)
        C = mix(base('green'),'pine',.54*ss(.16,-.60,nz)+.40*ss(.22,.44,np.abs(u)))
        C = mix(C,'leaf',.42*ss(-.15,.73,nz)+.15*bell(u,.21))
        if part == 'locks':
            C = mix(C,np.array([.52,.81,.555]),.23+.23*ss(-.6,.45,nz))
        return C*(.985+.072*np.sin(u*61+.64*np.sin(v*35))+.044*np.sin(u*128+v*6))[:,None]
    if part in ('coat','hakama','mask','scarf'):
        C = base({'scarf':'red','mask':'mask'}.get(part,'navy'))
        ridge = folds(part,P)
        C = mix(C,'wine' if part=='scarf' else 'fold',.58*ss(-.1,-1.1,ridge)+.34*ss(-.04,-.68,nz))
        C = mix(C,'silk' if part=='scarf' else 'blue',.44*ss(.0,.9,ridge))
        if part == 'coat':
            C = mix(C,np.array([.31,.423,.56]),.61*back)
            C = mix(C,'fold',.64*ss(.15,.22,a)*ss(-.10,-.62,nz))
            diag = .102+.656*(z-1.45)
            left = x+diag
            right = x-diag
            edge = np.minimum(np.abs(right),np.abs(left))
            edge = np.where(z<1.295,np.abs(x+.105*ss(1.302,1.125,z)),edge)
            C = mix(C,'inner',front*ss(.006,-.002,np.abs(x)-diag))
            C = mix(C,'fold',.76*front*ss(.037,.025,edge))
            C = mix(C,'white',front*ss(.025,.020,edge))
            C = mix(C,'ash',.5*line(right+.023,.0025)*front)
        if part == 'hakama':
            C = mix(C,'fold',.37*ss(.14,.018,a)*ss(.973,.696,z))
            C = mix(C,np.array([.319,.420,.550]),.62*back)
        if part == 'mask':
            C = mix(C,'fold',ss(1.643,1.528,z)*.64)
        if part == 'scarf':
            C = mix(C,'wine',.42*ss(.4,.75,nz))
            C = mix(C,np.array([.746,.357,.352]),.39*back)
        return C
    if part == 'tails':
        C = mix(base('red'),'wine',.78*ss(.27,.95,np.abs(nx))+.18*ss(.32,.03,z-1.00)+.15*ss(.37,.14,y))
        C = mix(C,'silk',.55*ss(.04,.65,nz)+.26*ss(.29,.15,y)+.18*ss(.64,.92,np.abs(ny)))
        # 日の当たる表と、折れて陰に入る裏の色を分ける。
        C = mix(C,'wine',.28*ss(-.15,.86,ny))
        return (1+.16*ss(.18,-.72,ny))[:,None]*C
    if part == 'obi':
        v = z-1.106-.028*a
        C = mix(base('black'),'ink',.84*line(np.abs(v)-.012,.004))
        return mix(C,'ash',.76*line(np.abs(v-.005)-.012,.005)+.13*back)
    if part == 'tie':
        v = a-.044+.18*(z-1.04)
        C = mix(base('black'),'ash',.34*ss(.35,.80,np.abs(ny))+.27*bell(v,.017)+.12*back)
        C = mix(C,'ink',.66*ss(.014,.034,np.abs(v))*ss(1.08,.94,z))
        return mix(C,'ink',.6*bell(np.abs(x)-.013+.28*(z-1.093),.006)*ss(1.066,1.09,z))
    if part in ARMS:
        _,level,depth,_,offset,clasp = ARMS[part]
        depth += ss(-.018,-.126,x)*offset
        h = z - (level+.066-.362*x)
        buckle = x-clasp
        C = mix(C,'slate',.69*ss(-.05,-.72,nz)+.52*ss(-.061,.025,y))
        C = mix(C,'ice',.27*ss(.24,.88,nz))
        # 指ぬき手袋から青い指がのぞく。
        C = mix(C,'inner',(x<.145)*ss(-.223,-.18,x))
        tips = ss(-.174,-.202,x)
        C = mix(C,'skin',tips)
        C = mix(C,'slate',.80*tips*ss(.12,.94,np.cos((z-.011+np.minimum(x+.206,0)*-.36)*261.8)))
        w = np.interp(x,[-.132,-.05,.012,.151],[.054,.053,.051,.067])
        border = np.minimum(np.minimum(.15-x,x+.132),np.minimum(w-np.abs(h), np.abs(h)+.011))
        leather = lacquer(base('red'),x,h,border,buckle)
        leather = mix(leather,'silk',.41*ss(.04,.94,nz))
        leather *= np.array([1.08,1.15,1.16])
        leather = mix(leather,'inner',ss(.019,.038,y-depth))
        leather = mix(leather,metal_clasp(leather,buckle,h,.019,.020),ss(depth,depth-.030,y))
        return mix(C,leather,ss(.158,.148,x)*ss(-.14,-.125,x))
    if part == 'gaiter':
        center = np.interp(z,[.14,.25,.39,.50],[.274,.260,.233,.214])
        u = x-center-.012*ss(.51,.155,z)
        v = z-.174*u
        C = mix(base('wrap'),'inner',.52*ss(.009,.002,np.abs(v-.168)))
        C = mix(C,'black',ss(.022,.018,np.minimum(np.abs(v-.250),np.abs(v-.418))))
        w = np.interp(v,[.225,.27,.384,.50],[.061,.061,.079,.083])
        h = .198+.015*bell(u,.042)
        edge = np.minimum(w-np.abs(u),np.minimum(.515-v,v-h))
        red = lacquer(base('red'),u,v,edge,v-.418)
        red = mix(red,'wine',.68*line(u,.0027)*ss(.025,.029,np.abs(v-.418)))
        red = mix(red,'thread',.80*line(u,.0016)*ss(.025,.030,np.abs(v-.418))*ss(-.30,.41,np.cos(v*541)))
        C = mix(C,'ash',.4*line(np.abs(v-.417)-.012,.003)+.4*line(np.abs(v-.250)-.012,.003))
        C = mix(C,'ink',.36*line(np.abs(v-.417)-.020,.003)+.36*line(np.abs(v-.250)-.020,.003))
        front_y = np.interp(z,[.20,.28,.42,.52],[-.01,-.034,-.072,-.084])
        C = mix(C,red,ss(-.004,.004,edge)*ss(front_y+.004,front_y-.003,y))
        return mix(C,metal_clasp(C,u,v-.418,.023,.017),ss(front_y,front_y-.024,y))
    if part == 'tabi':
        u = (x-ANKLE[0])*np.cos(TOE)+(y-ANKLE[1])*np.sin(TOE)
        v = (y-ANKLE[1])*np.cos(TOE)-(x-ANKLE[0])*np.sin(TOE)
        C = mix(base('white')*np.array([.89,.91,.94]),'inner',.72*line(u+.009,.003)*ss(-.14,-.195,v))
        panel = np.maximum(np.abs(u)-.060,-v-.134+.32*np.abs(u))
        C = mix(C,'rope',ss(.010,.005,panel)*ss(.072,.09,z)*ss(0,-.025,v))
        C = mix(C,'black',ss(-.001,-.006,panel)*ss(.076,.094,z)*ss(.00,-.025,v))
        straw = mix(base('straw'),'brass',.55*ss(-.08,.55,np.sin((v+u+z)*463)))
        strand = np.abs(v+.191-.72*np.abs(u+.008))
        cross = np.abs(v-.005-.68*(z-.134))
        cords = np.minimum(strand,np.minimum(cross,np.abs(v-.046+.16*u)))
        return mix(C,straw,np.maximum(ss(.041,.034,z),ss(.016,.012,cords)))
    if part == 'swords':
        C = base('saya')
        closest = np.full(len(P),1e3)
        for g,e,h in BLADES:
            axis,u,v,length = blade_frame(g,e)
            d = (P-g)@axis
            r = (P-g)@u
            s = (P-g)@v
            dist = np.hypot(r,s)
            alpha = np.arctan2(s,r)
            silk = mix(base('hilt'),'ink',.58*ss(.4,.86,np.cos(d*172+alpha*2)))
            diamond = np.abs(np.cos(d*87))+.73*np.abs(np.sin(alpha*2))
            silk = mix(silk,'gold',ss(.67,.30,diamond))
            saya = mix(base('saya'),'ash',.54*bell(alpha+.9,.27)+.15*ss(.15,.9,nz))
            shade = mix(saya,silk,ss(.079,.072,d))
            gold = mix(base('gold'),'gleam',ss(-.07,.56,nz))
            gold = mix(gold,'brass',.74*ss(.05,-.41,nz)+.58*line(d+.006,.002))
            fittings = np.maximum.reduce([ss(-h+.031,-h+.025,d),line(d+.002,.017),
                                           ss(length-.044,length-.037,d)])
            shade = mix(shade,gold,fittings)
            C = mix(C,shade,dist<closest)
            closest = np.minimum(closest,dist)
        return C
    return C


def detail(part, HP, HN, Scales, noise):
    rough = {'plate': .30, 'swords': .36, 'near': .46, 'far': .46, 'gaiter': .50,
             'face': .51, 'band': .54, 'fringe': .63, 'locks': .65}.get(part,.80)

    def surface(q):
        x,y,z = q.T
        h = np.zeros(len(q))
        t = np.full(len(q),.5)
        if part in ('coat','hakama','scarf','mask','tails','tie','obi','tabi'):
            g = noise(q*157)
            t += .65*(g-.5)
            h = g*.00070
        if part in ('coat','hakama','scarf','mask'):
            h += .0015*folds(part,q)
        if part in ('fringe','locks'):
            u,v = threads(q,FRINGE if part=='fringe' else LOCKS)
            h = .00045*np.sin(61*u+.64*np.sin(v*35))
        if part == 'obi':
            h -= .0025*bell(np.abs(z-1.106-.028*x)-.012,.006)
        if part == 'gaiter':
            v = z-.174*(x-.236)
            h += .0023*(line(v-.418,.02)+line(v-.25,.02))
        if part in ARMS:
            h += .0027*line(x-ARMS[part][-1],.020)
        return h,np.ones(len(q)),t,np.full(len(q),rough)
    return surface

