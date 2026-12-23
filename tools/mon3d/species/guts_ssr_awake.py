"""黒衣の大剣使い【覚醒】。黒鉄の面頬、獣のような重ね鎧と、裂けて風をはらむ外套。"""
import numpy as np
from sculpt import Part, rot, smoothstep as ss
from guts_ssr import Plates, unit, mix, tone, MOTION, BONES as BASE, BONE_R, displace, sheets


NAME = 'guts_ssr_awake'
CRISP = True
EXTRA = {'glow': .29, 'dim': .68, 'bound': 2.05}
SHADE = (.42, .43, .46)
PALETTE = {
    'steel': (69, 67, 67), 'edge': (121, 118, 116), 'black': (21, 20, 21),
    'lining': (14, 13, 15), 'cloth': (36, 36, 39), 'leather': (143, 122, 99),
    'fire': (255, 65, 18)
}
TEXEL = {
    'mask': 2.7, 'fangs': 2.22, 'horns': 1.57, 'padding': .42, 'neck': .58,
    'cuirass': 1.36, 'waist': 1.21, 'collar': 1.18, 'cape': 1.05,
    'mantle': 1.06, 'cowl': 1.27, 'blade': 1.10, 'grip': 1.45,
    'hand': 1.2, 'fist': 1.34, 'joint': .6, 'bootsL': .85, 'bootsR': .85
}

# 右手専用の部品はビルダーで X が反転する。肩から斜め後ろへ刃を通す。
SH = np.array([.223, .132, 1.536])
EL = np.array([.354, .104, 1.321])
WR = np.array([.398, -.133, 1.468])
PALM = np.array([.413, -.188, 1.522])
AX = unit([-1, .889, .309])
UP = unit(np.cross(AX, [0, -1, 0]))
FLAT = np.cross(UP, AX)
LS = np.array([.216, .012, 1.488])
LE = np.array([.296, .034, 1.222])
LW = np.array([.241, .077, 1.049])
TURN = rot(21, 19, -36)
REV = np.array([-1, 1, 1])
STEP = .151


def stride(z):
    return STEP*np.clip((1.045-z)/.901, 0., 1.)


def leg_bones(sign):
    s = 'L' if sign > 0 else 'R'
    h = (sign*.089, .017, 1.045)
    k = (sign*.064, -.027+sign*stride(.655), .655)
    a = (sign*.024, .021+sign*STEP, .144)
    return {'thigh'+s: ('hips', h, k), 'shin'+s: ('thigh'+s, k, a),
            'foot'+s: ('shin'+s, a, (sign*.031, -.167+sign*STEP, .041))}


BONES = {
    **BASE,
    'hips': (None, (0, .017, 1.045), (0, .017, 1.15)),
    'spine': ('hips', (0, .017, 1.15), (0, .016, 1.26)),
    'chest': ('spine', (0, .016, 1.26), (0, .012, 1.516)),
    'neck': ('chest', (0, .012, 1.516), (0, -.023, 1.582)),
    'head': ('neck', (0, -.023, 1.582), (0, -.039, 1.810)),
    'crest1': ('head', (0, 0, 1.774), (0, 0, 1.835)),
    'crest2': ('crest1', (0, 0, 1.835), (0, 0, 1.895)),
    **leg_bones(1), **leg_bones(-1),
    'clavL': ('chest', (.096, .012, 1.49), LS),
    'clavR': ('chest', (-.096, .012, 1.49), SH*REV),
    'armL': ('clavL', LS, LE), 'foreL': ('armL', LE, LW),
    'handL': ('foreL', LW, LW + TURN @ [0, 0, -.120]),
    'toolL': ('handL', LW + TURN @ [0, 0, -.09], LW + TURN @ [0, 0, -.45]),
    'armR': ('clavR', SH*REV, EL*REV), 'foreR': ('armR', EL*REV, WR*REV),
    'handR': ('foreR', WR*REV, PALM*REV),
    'toolR': ('handR', PALM*REV, (PALM + AX*1.48)*REV),
    'cape1': ('chest', (0, .175, 1.513), (0, .39, .985)),
    'cape2': ('cape1', (0, .39, .985), (0, .65, .295))
}


def helmet():
    neck = Plates('neck', 'neck', 64, step=.006)
    neck.oval([(1.475,.082,.082,0,.012), (1.57,.064,.079,0,-.010),
               (1.678,.060,.072,0,-.027)], 'black', half=True, n=16)
    m = Plates('mask', 'head', 658, step=.0022)
    # 各断面の前半は、鼻梁、目頭、目尻、こめかみを結ぶ折れ線。後半は後頭部。
    def band(front, ear, rear):
        x, y, z = ear
        return [*front, ear, (.83*x, .045, rear-.008), (.49*x, .072, rear),
                (0, .081, rear+.003)]
    rings = [
        band([(0,-.143,1.554),(.019,-.123,1.577),(.042,-.095,1.599),(.060,-.06,1.615)],
             (.068,-.021,1.621), 1.59),
        band([(0,-.164,1.589),(.026,-.145,1.612),(.057,-.116,1.644),(.079,-.078,1.665)],
             (.083,-.021,1.656), 1.625),
        band([(0,-.153,1.601),(.025,-.137,1.624),(.056,-.105,1.656),(.078,-.073,1.679)],
             (.084,-.021,1.672), 1.648),
        band([(0,-.168,1.616),(.027,-.145,1.642),(.055,-.116,1.670),(.080,-.078,1.692)],
             (.091,-.021,1.690), 1.676),
        band([(0,-.179,1.658),(.024,-.158,1.681),(.056,-.126,1.709),(.079,-.087,1.732)],
             (.091,-.029,1.722), 1.694),
        band([(0,-.165,1.671),(.023,-.149,1.69),(.054,-.12,1.717),(.078,-.084,1.741)],
             (.088,-.024,1.741), 1.718),
        band([(0,-.183,1.678),(.026,-.16,1.701),(.056,-.131,1.729),(.081,-.088,1.754)],
             (.091,-.029,1.758), 1.746),
        band([(0,-.164,1.731),(.034,-.144,1.72),(.058,-.130,1.744),(.079,-.088,1.763)],
             (.087,-.026,1.774), 1.764),
        band([(0,-.133,1.788),(.033,-.12,1.777),(.061,-.099,1.761),(.073,-.073,1.770)],
             (.078,-.026,1.784), 1.774),
        [(0,-.060,1.818), (.02,-.061,1.808), (.043,-.058,1.797), (.056,-.050,1.793),
         (.057,-.016,1.797), (.045,.021,1.796), (.027,.043,1.793), (0,.052,1.795)],
        [(0,-.026,1.825),(.008,-.024,1.821),(.014,-.019,1.817),(.016,-.011,1.815),
         (.016,.000,1.814), (.013,.012,1.813), (.008,.017,1.813), (0,.019,1.816)]
    ]
    m.loft(rings, 'steel', half=True)
    # 目と鼻の間に落ちる影を残し、その奥に細い火を置く。
    m.loft([
        [(.009,-.174,1.665),(.016,-.172,1.665),(.015,-.168,1.674),(.009,-.171,1.674)],
        [(.027,-.159,1.681),(.032,-.158,1.682),(.033,-.155,1.703),(.025,-.159,1.699)],
        [(.057,-.133,1.71),(.060,-.128,1.711),(.059,-.125,1.727),(.054,-.131,1.724)],
        [(.073,-.104,1.737),(.074,-.102,1.737),(.073,-.102,1.741),(.072,-.104,1.741)]
    ], 'fire')
    # 目尻から後ろに反る頬板。下顎には短い三角の歯を噛み合わせる。
    f = Plates('fangs', 'head', 210, step=.0024)
    for j in range(3):
        z = 1.696 - .031*j
        f.loft([
            [(.048,-.121,z-.046),(.057,-.124,z-.042),(.066,-.103,z-.019),(.048,-.09,z-.016)],
            [(.076,-.068,z-.022),(.091,-.076,z-.006),(.098,-.061,z+.019),(.074,-.036,z+.019)],
            [(.085,-.019,z-.019),(.099,-.031,z+.001),(.11,-.021,z+.021),(.082,.006,z+.013)],
            [(.096,.009,z+.014),(.114,.002,z+.026),(.116,.005,z+.029),(.091,.02,z+.016)]
        ], 'steel')
    for i in range(4):
        x = .011 + .017*i
        z = 1.613+x*.975
        y = -.166+.90*x
        f.ridge([(z-.021,x+.002,y-.001,.001,.002), (z-.002,x,y,.009,.008),
                 (z+.01,x-.002,y+.002,.008,.006)], 'edge')
    h = Plates('horns', 'head', 212, step=.002)
    # 一枚一枚を菱形断面で起こし、内側の一対をわずかに長くする。
    for off, depth, lift in [(0, 0, 0), (.019, .049, -.028)]:
        path = [(.053,-.111,1.740,.010,.012), (.067,-.077,1.772,.018,.018),
                (.071,-.062,1.814,.013,.016), (.071,-.053,1.851,.009,.010),
                (.065,-.046,1.899,.0008,.001)]
        h.loft([[(x+off+a*w, y+depth+b*d, z+lift) for a,b in
                 [(0,-1),(1,0),(.4,.81),(-.42,1),(-1,0)]]
                for x,y,z,w,d in path], 'steel')
    return [neck, m, f, h]


def body():
    p = Part('padding', voxel=.010, tris=108)
    p.bones = ['hips','spine','chest']
    p.chain([(0,.015,.966,.119), (0,.02,1.045,.114), (0,.018,1.186,.089),
             (0,.014,1.37,.113), (0,.01,1.513,.093)], mat='lining')
    p.ball((.082,.013,1.012), (.097,.104,.101), mat='lining', mirror=True, k=.025)
    c = Plates('cuirass', None, 456, step=.004)
    c.bones = ['chest', 'spine']
    # 腹の山形の下縁。脇へ回りながら曲がり、段ごとにせり出す。
    rings = []
    for z,w,d,lift in [(1.12,.149,.128,0), (1.151,.160,.144,.009),
                       (1.164,.151,.132,.010), (1.189,.148,.134,.016),
                       (1.206,.137,.123,.018), (1.224,.149,.14,.030),
                       (1.233,.141,.132,.035), (1.25,.155,.147,.056),
                       (1.262,.153,.134,.061), (1.281,.171,.155,.073),
                       (1.305,.198,.156,.074), (1.315,.216,.175,.076),
                       (1.345,.221,.176,.067), (1.395,.217,.163,.041),
                       (1.479,.201,.134,.007), (1.53,.148,.111,0)]:
        rings.append([(w*x,.013-d*y,z+lift*a) for x,y,a in
                      [(0,1.14,1),(.57,.95,.38),(.77,.78,.10),(.90,.54,-.01),
                       (1,.09,.01),(.91,-.55,.12),(.58,-.86,.17),(0,-1,.26)]])
    c.loft(rings, 'steel', half=True)
    w = Plates('waist', 'hips', 288, step=.0049)
    w.oval([(.932,.093,.081,0,.011),(1.017,.173,.126,0,.019),
            (1.090,.167,.138,0,.014),(1.101,.178,.146,0,.018),
            (1.126,.173,.144,0,.018),(1.151,.151,.134,0,.014)],'black',half=True)
    w.ridge([(.925,0,-.125,.003,.005), (.987,0,-.149,.038,.016),
             (1.071,0,-.151,.068,.021),(1.112,0,-.138,.088,.022),
             (1.121,0,-.12,.079,.024)], 'steel', half=True)
    w.loft([
        [(.235,-.057,.975),(.241,-.048,.97),(.237,-.03,.981),(.229,-.024,.995)],
        [(.177,-.10,1.048),(.204,-.059,1.031),(.206,.060,1.018),(.172,.085,1.04)],
        [(.118,-.113,1.105),(.179,-.072,1.133),(.184,.058,1.125),(.125,.103,1.082)]
    ], 'steel')
    return [p, c, w]


def inset(z):
    return .038-.012*ss(.22,.59,z)-.02*ss(.68,1.05,z)


def legs(sign):
    only = True if sign > 0 else 'R'
    side = 'L' if sign > 0 else 'R'
    t = Plates('thigh'+side, 'thigh', 234, only, step=.0039)
    def thigh(r, a, i):
        front = np.maximum(0, np.cos(a))
        r[:,1] -= .016*front**10
        if i < 3:
            r[:,2] += .036*front**5
        if i >= 4:
            r[:,2] += (.042*np.sin(a) - .03*(1-front))*(.49 if i==4 else 1)
        return r
    t.oval([(.642,.060,.068,.091,-.025),(.679,.071,.078,.092,-.024),
            (.701,.078,.085,.093,-.018),(.782,.091,.096,.098,-.01),
            (.892,.104,.111,.102,.0),(.979,.097,.107,.101,.008),
            (1.035,.091,.101,.096,.008),(1.061,.075,.076,.092,.009)],
           'steel', n=28, power=.93, shape=thigh)
    k = Part('joint', voxel=.007, tris=54, bone='thigh', only=only)
    k.ball((.064,-.026+sign*stride(.655),.655),(.067,.074,.08), mat='black')
    s = Plates('greave'+side, 'shin', 356, only, step=.004)
    def shin(r,a,i):
        f = np.maximum(0, np.cos(a))
        r[:,1] -= (.017 if i < 7 else .024)*f**10
        if i < 3:
            r[:,2] += .027*f**4
        elif i >= 6:
            r[:,2] += (.028 if i >= 8 else -.025)*f**5
        return r
    s.oval([(.176,.055,.067,.061,.015), (.21,.058,.074,.062,.012),
            (.30,.055,.067,.065,.02), (.396,.074,.086,.074,.021),
            (.477,.083,.097,.081,.008), (.546,.076,.085,.086,-.004),
            (.589,.073,.08,.088,-.011), (.611,.079,.09,.09,-.019),
            (.66,.079,.081,.09,-.024), (.682,.064,.066,.09,-.026)],
           'steel', n=24, shape=shin)
    s.ridge([(.558,.09,-.119,.005,.005),(.603,.09,-.129,.059,.022),
             (.636,.09,-.125,.047,.024),(.672,.09,-.122,.006,.009)], 'steel')
    for d in (-1,1):
        s.ridge([(.581,.09,-.114,.006,.008), (.625,.09+.044*d,-.114,.023,.017),
                 (.684,.09+.083*d,-.077,.002,.004)], 'steel')
    b = Plates('boots'+side, 'foot', 202, only, step=.0046)
    def boot(r,a,i):
        if i>=2:
            r[:,2] += .022*np.maximum(0,np.cos(a))**9
        return r
    b.oval([(.001,.069,.13,.066,-.056),(.017,.073,.146,.066,-.058),
            (.05,.072,.142,.066,-.058), (.067,.068,.118,.064,-.039),
            (.106,.058,.088,.062,-.016), (.158,.056,.069,.062,.013),
            (.20,.054,.064,.062,.021), (.232,.047,.053,.062,.021)],
           'steel', power=.77, n=24, shape=boot)
    for part in (t,s,b):
        for pts,_,_ in part.pieces:
            pts[:,0] -= inset(pts[:,2])
            pts[:,1] += sign*(STEP if part is b else stride(pts[:,2]))
    return [t,k,s,b]


def at(t, v=0, f=0):
    return PALM + np.asarray(t)[...,None]*AX + np.asarray(v)[...,None]*UP + np.asarray(f)[...,None]*FLAT


def arms():
    out = []
    # 肩当ての稜は前後をつなぐ。外端が一つに尖り、腕側の縁は階段状に落ちる。
    for side,a,b,c,only in [('L',LS,LE,LW,True), ('R',SH,EL,WR,'R')]:
        pad = Plates('pad'+side, 'clav', 270, only, step=.0043)
        for j in range(2):
            profiles = []
            for x,r,h,z in [(.117,.078,.054,1.451),(.139,.142,.074,1.454),
                            (.172,.151,.092,1.464),(.222,.146,.081,1.473),
                            (.279,.116,.053,1.471),(.314,.075,.023,1.465),
                            (.35,.006,.004,1.483)]:
                # 内縁の小さな返し。下段は腕に沿わせる。
                h += .079*ss(.195,.138,x)*(1-j)
                ring = []
                for u,v in [(-.95,-.05),(-1.08,.13),(-.87,.39),(-.55,.79),
                            (0,1),(.58,.82),(.9,.42),(1.07,.13),(.95,-.1),
                            (.65,-.31),(0,-.36),(-.67,-.31)]:
                    dx = -.003*j - .029*ss(.91,1.06,abs(u))*ss(.223,.14,x)
                    lift = j*(.016+.082*ss(.34,.145,x))
                    ring.append((x+dx,.008+u*(r-.007*j),z+h*v-lift-.032*ss(.19,.124,x)))
                profiles.append(ring)
            pad.loft(profiles, 'steel')
        up = Plates('arm'+side, 'arm', 197, only, step=.0052)
        low = Plates('bracer'+side, 'fore', 238, only, step=.0044)
        def sleeve(p, start, end, rings, guard):
            axis = unit(end-start)
            across = unit(np.cross(axis, [0,-1,0]))
            if across[0]<0:
                across = -across
            forward = np.cross(across,axis)
            phi = np.arange(20)*np.pi/10
            sn,cs = np.sin(phi),np.cos(phi)
            sections = []
            for q,w in rings:
                rise = np.zeros_like(phi)
                if guard:
                    rise -= max(0,1-q/.49)*.078*np.maximum(sn,0)**7
                    rise += .012*np.maximum(cs,0)**6
                else:
                    rise += .019*sn-.018*np.maximum(cs,0)**4
                v = (start+(end-start)*q + rise[:,None]*axis
                     + (sn*w)[:,None]*across
                     + (cs*(w+.004)+(.013 if guard else .006)*cs**9)[:,None]*forward)
                sections.append(v)
            p.loft(sections,'steel')
        sleeve(up, a, b, [(-.096,.061),(.16,.08),(.29,.084),(.31,.079),(.47,.084),
                          (.50,.074),(.66,.082),(.69,.070),(.84,.073),(.88,.059),
                          (1,.062),(1.11,.043)], False)
        sleeve(low, b, c, [(-.16,.033),(-.061,.059),(.041,.065),(.075,.079),
                           (.18,.073),(.31,.073),(.68,.059),(.91,.049),(.95,.054),
                           (1.04,.047),(1.085,.039)], True)
        out.extend([pad, up, low])
    h = Part('hand', voxel=.0033, tris=248, bone='hand', only=True, soft=.0014)
    def palm(x,y,z):
        return LW + TURN @ [x,y,z]
    h.ball(palm(0,0,-.034), (.043,.055,.064), TURN, mat='steel')
    for i in range(4):
        y = -.039+.025*i
        z = -.149+.006*abs(1-i)+.015*(i==3)
        h.chain([(*palm(.019,y,-.064),.016),(*palm(.013,y,-.119),.014),
                 (*palm(-.023,y+.004,z),.012),(*palm(-.045,y+.005,z+.004),.008)],
                n=3, k=.002, mat='steel')
    h.chain([(*palm(.008,-.034,-.028),.023), (*palm(-.029,-.064,-.067),.019),
             (*palm(-.045,-.065,-.108),.012)], n=2, k=.006, mat='steel')
    fist = Part('fist', voxel=.0032, tris=232, bone='tool', only='R', soft=.0014)
    fist.ball(at(0,-.022,-.021),(.057,.047,.059),mat='steel')
    for i in range(4):
        t = (i-1.5)*.026
        fist.chain([(*at(t,-.018,-.029),.018), (*at(t,.036,-.021),.017),
                    (*at(t,.034,.021),.016), (*at(t-.005,.003,.038),.013)],
                   k=.002, n=3, mat='steel')
    fist.cone(at(.03,-.041,.01),at(.059,.016,.029),.023,.016,k=.006,mat='steel')
    # 手首の内側は手甲と別に巻く。柄が手の中で回っても籠手へつながる。
    wrist = Plates('wrist','hand',66,only='R',step=.0043)
    wrist.tube(WR,PALM,[(-.19,.041,.042),(.20,.047,.05),(.73,.045,.044),
                        (1.02,.034,.031)],'black',n=12)
    return [*out, h, wrist, fist]


def sword():
    # 黒い地と研がれた上下の刃、厚みが切っ先で消える八角断面。
    b = Plates('blade','tool',144,only='R',step=.008)
    def section(t,lower,upper,lo,hi,f):
        return [at(t,v,h) for v,h in [(lower,-.004),(lo,-f),(hi,-f),(upper,-.004),
                                       (upper,.004),(hi,f),(lo,f),(lower,.004)]]
    b.loft([section(*v) for v in [(.122,-.112,.133,-.067,.081,.032),
                                   (.136,-.112,.133,-.067,.081,.034),
                                   (1.387,-.105,.121,-.064,.076,.034),
                                   (1.438,-.075,.121,-.032,.076,.034),
                                   (1.53,-.024,.077,.018,.034,.034),
                                   (1.634,.027,.031,.028,.030,.005)]],'steel')
    g = Plates('grip','tool',112,only='R',step=.0033)
    a = np.arange(12)*np.pi/6
    g.loft([at(t,r*np.sin(a),r*np.cos(a)) for t,r in
            [(-.347,.029),(-.332,.04),(-.256,.038),(-.248,.025),(-.236,.022),
             (.096,.022),(.104,.031),(.148,.037)]], 'leather')
    guard = Plates('guard','tool',94,only='R',step=.0041)
    a = np.linspace(-np.pi/2, np.pi/2, 16)
    guard.loft([at(.121+r*np.cos(a), r*np.sin(a), f) for f,r in
            [(-.054,.072),(-.047,.078),(.047,.078),(.054,.072)]], 'steel')
    pivot = Plates('pivot','tool',40,only='R',step=.0036)
    pivot.tube(at(.157,0,-.064),at(.157,0,.064),
           [(0,.012,.012),(.11,.019,.019),(.89,.019,.019),(1,.012,.012)],
           'edge',n=12,normal=UP)
    ties = Plates('ties','tool',92,only='R',step=.0044)
    start = at(-.256,-.007)
    for i,l in enumerate([.167,.202,.137]):
        rings = []
        for t,w in [(0,.014),(.28,.019),(.66,.026),(1,.001)]:
            anchor = start+[(.027+.039*(i-1))*t-.012*np.sin(t*5), .034*t-.009*i*t,-l*t]
            rings.append([anchor+[a*w,.006*d,0] for a,d in [(-1,0),(.32,-1),(1,0),(.13,.8)]])
        ties.loft(rings,'leather')
    return [b,g,guard,pivot,ties]


def collar():
    p = Plates('collar','chest',370,only=True,step=.0048)
    a = np.arange(72)*np.pi/36
    def ring(w, d, h, sag, tilt, skew):
        flare = .012*np.sin(3*a+h*9)+.005*np.sin(7*a)
        drop = (np.maximum(np.cos(a+skew),0)**1.65*sag
                + .027*np.maximum(-np.cos(a),0)**2)
        return np.c_[(w+.48*flare)*np.sin(a), -.01-(d+flare)*np.cos(a),
                     h-drop+.009*np.sin(4*a+h*15)+tilt*np.sin(a)]
    p.loft([ring(*r) for r in [
        (.173,.162,1.502,.075,.027,.27), (.207,.193,1.524,.101,.036,.27),
        (.207,.202,1.543,.101,.042,.25), (.196,.178,1.548,.102,.028,.24),
        (.209,.203,1.575,.103,.04,.20), (.198,.191,1.586,.101,.04,.15),
        (.179,.175,1.59,.098,.019,.07), (.184,.177,1.614,.093,.02,-.15),
        (.166,.162,1.626,.088,.016,-.21), (.124,.14,1.625,.061,.012,-.14),
        (.092,.105,1.605,.056,.013,-.09),(.089,.10,1.51,.054,.014,0)]],'cloth')
    return p


# 背面の外套。肩から裾にかけて空気を含み、左右へひだが開く。
HEMS = {
    'cape': [(-1,.454),(-.963,.502),(-.924,.456),(-.88,.535),(-.837,.392),
             (-.791,.472),(-.727,.398),(-.691,.332),(-.616,.202),(-.53,.379),
             (-.482,.507),(-.396,.327),(-.322,.458),(-.223,.582),(-.142,.72),
             (-.044,.838),(.02,.877),(.105,.807),(.178,.667),(.225,.471),
             (.272,.438),(.331,.27),(.386,.442),(.465,.338),(.512,.251),
             (.538,.184),(.627,.421),(.681,.331),(.763,.436),(.815,.368),
             (.888,.451),(.937,.435),(.98,.499),(1,.52)],
    'mantle': [(-1,.537),(-.982,.569),(-.933,.644),(-.846,.719),(-.773,.829),
               (-.714,.773),(-.614,.664),(-.537,.841),(-.457,.825),(-.321,.865),
               (-.179,.973),(-.075,.966),(.035,1.045),(.154,.879),(.304,.752),
               (.393,.915),(.454,1.001),(.5,.887),(.607,.746),(.68,.561),
               (.746,.697),(.83,.717),(.879,.606),(.91,.532),(1,.64)],
    'cowl': [(-1,1.51),(-.86,1.38),(-.59,1.271),(-.28,1.167),(-.125,1.085),
             (-.054,1.162),(.132,1.229),(.421,1.303),(.763,1.406),(1,1.486)]
}


def hem(part, u):
    a,b = np.array(HEMS[part]).T
    return np.interp(u,a,b)


def spread(t):
    return .172 + .37*t + .151*t*t + .025*ss(.37,.82,t)*ss(1.21,1.04,t)


def drift(t):
    return -.026*t*t-.015*np.sin(3.67*t)


# 後ろから見ると左は長いひだが流れ、右は風で一段持ち上がる。
# 肩での位置、垂れ下がり、裾の開き、幅。半径を裾へ向かって拡げる。
PLEATS = [
    (-.161,-.231,-.242,.031),(-.107,-.146,-.247,.027),
    (-.047,-.116,-.122,.033),(.009,-.014,-.063,.025),
    (.079,.015,.125,.034),(.117,.113,.191,.029),(.16,.226,.195,.026)
]


def folds(x,z):
    t = 1.515-z
    u = (x-drift(t))/spread(t)
    row = np.zeros_like(x)
    for i,(start,fall,flare,w) in enumerate(PLEATS):
        path = start + fall*t + flare*t*t + .021*np.sin(t*5+i*.8)*t
        q = (x-path)/(w*(.82+1.5*t))
        row += np.exp(-q*q*1.25) - .88*np.exp(-((q+.92)/.69)**2)
    breeze = .32*np.sin(24*u+2.1*np.cos(t*4+2*u))+.14*np.sin(41*u-4*t)
    return (row+.85*breeze)*ss(-.113,.154,t)


def cowl_fold(x, z):
    d = x+.034
    arc = 1.571-z + (3.64+6.8*(1.55-z))*d*d + .34*d
    return np.sin(arc*82+.83*np.sin(11*arc)) + .28*np.sin(166*arc+2.8)


def cloth_point(part,u,z):
    t = 1.515-z
    if part=='cowl':
        x = .197*u - .047*t
    else:
        x = spread(t)*u + drift(t)
    a = (x-drift(t))/spread(t)
    # 低い周波数の波を立体に、細かなしわを法線と色に分担させる。
    basin = a + .178*t + .106*np.sin(4.17*t-1.85*a)
    fold = np.sin(13.35*basin+.63) + .28*np.cos(22*basin+1.6)
    y = (.176 + .403*t + .017*np.sin(4*t) - .088*ss(.63,1.385,t) - (.071+.136*t)*a**2
         + (.021+.018*t)*fold*ss(-.06,.38,t) + .011*t*np.sin(7*a+3*t))
    roll = ss(.122,0,z-hem(part,u))
    if part=='mantle':
        y += .061+.011*np.sin(u*13+1.7*t) + roll*(.028+.014*np.sin(11*u))
    elif part=='cowl':
        y += .118 + .009*cowl_fold(x,z) + .01*roll - .036*ss(1.469,1.59,z)
    else:
        y -= roll*(.021+.012*np.sin(15*u))
    return x,y


def cloth_shell(part, budget, n, m, depth, seed):
    """厚い一枚の布。格子を裾の形に裁ってから、表裏の外周を細い小口でつなぐ。"""
    p = Plates(part,None,budget,only=True)
    p.bones = ['chest','cape1','cape2'] if part!='cowl' else ['chest','cape1']
    rng = np.random.default_rng(seed)
    line = np.linspace(-1,1,n)
    edge = hem(part,line)
    r = {'cape':.046, 'mantle':.043, 'cowl':.013}[part]
    for count,w in [(33,.51), (71,.34), (n,.35)]:
        edge += w*r*np.interp(line,np.linspace(-1,1,count),rng.uniform(-1,1,count))
    for j in range(4,n-3,6):
        edge[j] += rng.uniform(.7,1.9)*r
        edge[j+1] -= rng.uniform(.34,.81)*r
    if part=='cape':
        # 裂け目の間に布の舌を残す。風を受ける側は細かく、反対は深く。
        for start, height in [(-.731,.152),(-.497,.198),(-.268,.093),
                              (.305,.119),(.409,.173),(.685,.124),(.83,.09)]:
            edge += .52*height*ss(.03,.003,abs(line-start))
    u,v = np.meshgrid(line, np.linspace(0,1,m))
    top = 1.598 if part=='cowl' else 1.54
    z = top - .052*u*u*(1-v) - (top-edge.min()+.035)*v
    x,y = cloth_point(part,u,z)
    x += ss(.945,1,abs(u))*(.007*np.sin(86*z)+.009*np.cos(54*z))*ss(1.4,.9,z)
    outer = np.stack([x,y,z],-1).reshape(-1,3)
    ids = np.arange(n*m).reshape(m,n)
    i = ids[:-1,:-1][z[:-1,:-1]>=edge[:-1]]
    tris = np.vstack((np.c_[i,i+1,i+n],np.c_[i+n,i+1,i+n+1]))
    used, new = np.unique(tris,return_inverse=True)
    t = new.reshape(-1,3)
    outer = outer[used]
    inner = outer-[0,depth,0]
    borders = np.vstack([t[:,[i,(i+1)%3]] for i in range(3)])
    _, first, count = np.unique(np.sort(borders,axis=1),axis=0,return_index=True,return_counts=True)
    a,b = borders[first[count==1]].T
    size = len(outer)
    faces = np.vstack((t,t[:,::-1]+size,np.c_[b,a,a+size],np.c_[a+size,b+size,b]))
    p.pieces.append((np.vstack([outer, inner]),faces,'cloth'))
    return p


def parts():
    return [*body(), *legs(1), *legs(-1), *arms(), *sword(), collar(), *helmet(),
            cloth_shell('cape',1360,199,183,.029,41),
            cloth_shell('mantle',606,153,138,.025,14),
            cloth_shell('cowl',326,101,78,.024,29)]


def line(d,w=.003,soft=.0031):
    return ss(w+soft,w-soft,abs(d))


def cloth_paint(part,P,N,noise):
    x,y,z=P.T
    t = 1.515-z
    thread = noise(P*[246,211,162])
    grain = noise(P*75)
    if part=='collar':
        angle = np.arctan2(x,-.012-y)
        h = z + .104*np.maximum(0,np.cos(angle+.19))**1.66 - .03*np.sin(angle)
        w = np.sin(170*h+np.cos(4*angle)) + .37*np.sin(339*h-.5*np.sin(7*angle))
        w -= .73*np.exp(-((h-1.576+.019*np.sin(angle*3))/.008)**2)
        value = 36 + 21*w + 12*N[:,2] + 19*(thread-.5) + 12*(grain-.5)
        return value[:,None]/255*tone((249,245,249))
    u = (x-drift(t))/spread(t)
    val = folds(x,z)
    if part=='cowl':
        u = (x+.047*t)/.197
        val = cowl_fold(x,z)*.57+.15*val-.14
    elif part=='mantle':
        val = val+.15*np.sin(19*u+1.9*t)
        sweep = (x-.021+.21*t+.52*t*t)/(.068+.098*t)
        val += (.51*np.sin(5.14*sweep)-.72*np.exp(-((sweep-.38)/.33)**2))*ss(.11,-.28,u)
    # 曲がった稜も裏地と混ざらないよう、外面からの深さで判定。
    rear = ss(-.019,-.006,y-cloth_point(part,u,z)[1])
    fray = z-hem(part,u) + .094*(thread-.5) + .065*(grain-.5)
    # 綿毛の立つ稜だけ少し青く、すり切れた先端はわずかに褐色がかる。
    weather = ss(.87,.23,z)+.61*ss(.67,1,abs(u))
    under = 1-rear
    mottling = noise(P*[19,18,9])
    value = (51 + 28*val + 4*weather + 7*(mottling-.5) + 10*(grain-.5)
             + 22*(thread-.5))
    value *= .53+.47*rear
    if part=='cape':
        value *= .87+.13*ss(1.05,.56,z)
        drop = z-hem('mantle',u)
        value *= 1-.46*ss(-.067,.015,drop)
        value += 19*ss(.45,.93,abs(u))*(1-rear)
    value += 16*ss(.13,.042,fray) + 7*ss(.89,1,abs(u)) - 5*under
    c = value[:,None]/255*tone((214,224,244))
    worn = ss(.119,.008,fray)*(.20+.22*thread)
    c = mix(c,tone((79,69,72)),worn)
    fibres = ss(.54,.79,noise(P*[203,181,68]))*ss(.085,.029,fray)
    c = mix(c,tone((144,121,111)),fibres*.77)
    return mix(c,tone((14,13,15)),.68*ss(.045,-.026,fray))


def sword_paint(part, P, N, noise):
    rel = P-PALM
    t, v, f = rel@AX, rel@UP, rel@FLAT
    n = noise(P*48)
    grain = noise(P*155)
    if part=='blade':
        q = v/(1-.055*(t-.148))+.0027*(n-.5)
        bevel = ss(.070,.076,abs(q-.007))
        tip = ss(.0,.006,np.maximum(.55*(t-1.389)-.064-v, .46*(t-1.438)-.076+v))*ss(1.37,1.40,t)
        light = (np.sin(7*t+.84) + .71*np.cos(12*t+f*6))*.5
        d = (42 + 5*light + 11*(n-.5) + 53*(grain-.5)
             + 42*ss(.63,.93,grain)*ss(.37,.68,n))
        c = d[:,None]/255*tone((253,244,244))
        val = (114+26*light+83*ss(-.084,.063,v)+24*(n-.5)+23*(grain-.5))
        val += tip*(29+28*np.cos(f*49)) + 21*line(abs(q)-.07,.0017)
        # 切っ先では身の中心まで磨かれ、下刃に沿って色が変わる。
        val += 26*tip*ss(.082,-.03,v)
        c = mix(c, val[:,None]/255*tone((255,246,243)), bevel+tip)
        return mix(c,tone((245,240,236)),.44*line(abs(q-.007)-.115,.003))
    if part=='ties':
        value = 130 + 41*N[:,2] + 25*N[:,0] + 51*(grain-.5)
        return value[:,None]/255*tone((255,226,191))
    phase = (t*44+v*11)%1
    cord = 148 + 31*np.sin(phase*6.28)+46*(n-.5)+48*(grain-.5)
    cord -= 67*line(phase-.9,.08,.1)
    c = cord[:,None]/255*tone((255,224,193))
    if part=='pivot':
        return (99+39*N[:,2]+35*(grain-.5))[:,None]/255*tone((252,244,243))
    ring = np.hypot(t-.121,v)
    pin = np.hypot(t-.157,v)
    val = 84+N[:,2]*32+28*(n-.5)+36*(grain-.5)
    val += 33*line(ring-.072,.004) + 45*line(pin-.013,.003)
    val -= 59*line(ring-.058,.005) + 41*line(pin-.021,.004)
    ferrule = val[:,None]/255*tone((255,241,232))
    return mix(c,ferrule,((t>.097)|(t<-.248)))


def iron(P, N, noise):
    x,y,z = P.T
    nx,ny,nz = N.T
    # 黒鉄の中に空と地面の境、磨いた稜の細い映り込みを描く。
    grain = noise(P*122)
    pit = noise(P*[50,47,28])
    lit = .24 + .52*nz + .13*nx + .19*abs(ny)
    reflex = np.exp(-((nx-.29)/.225)**2)*ss(.16,.88,abs(ny))
    bands = 29*np.exp(-((nx-.39)/.097)**2)+18*np.exp(-((nx+.56)/.080)**2)
    value = (17+56*lit.clip(0,1)+28*reflex+bands + 9*(pit-.5)+14*(grain-.5)
             + 10*(noise(P*14)-.5))
    return value[:,None]/255*tone((247,246,252))


def rim(c,d,width=.004,strength=1.):
    c = mix(c,tone((13,11,13)),.95*strength*line(d,width))
    c = mix(c,tone((154,147,142)),.70*strength*line(d+width+.001,.0027,.0034))
    return c


def rivet(c,x,z,r=.006,mask=1):
    c = mix(c,tone((21,19,19)),mask*line(np.hypot(x,z),r+.002))
    c = mix(c,tone((104,97,94)),mask*line(np.hypot(x,z),r-.001))
    return mix(c,tone((223,213,203)),mask*line(np.hypot(x+.001,z-.002),.0023,.0016))


def mask_paint(part,P,N,C,noise):
    x,y,z = P.T
    c = iron(P,N,noise)
    if part=='horns':
        return c*(1.08+.27*np.sign(N[:,0]))[:,None]
    if part=='fangs':
        tooth = ss(.07,.045,x)
        return c*(1.22-.29*tooth+.21*N[:,2])[:,None]
    front = ss(-.027,-.101,y)
    side = ss(.059,.091,x)
    c = mix(c,tone((22,21,24)),.48*side)
    # 額の盾形の折り面、頂部を貫く細い峰。
    top = 1.746-.75*x+1.87*np.maximum(0,x-.036)
    c *= 1.16
    c = rim(c,z-top,.004,.97*front)
    c = mix(c,tone((25,23,23)),.52*front*ss(.004,.031,z-top)*ss(1.812,1.77,z)*ss(.011,.035,x))
    c = mix(c,tone((205,199,192)),.64*line(x,.002)*ss(1.69,1.75,z)*ss(.04,-.025,y))
    c = mix(c,tone((126,118,112)),.5*front*line(z-1.786+.395*x,.002))
    # 外に向かって吊り上がる目。黒い眼窩に朱を映し、細い橙の芯を残す。
    q = z-1.664-.97*x+.005*np.sin(x*86+1.49)
    eye = front*ss(.009,.025,x)*ss(.073,.049,x)
    c = mix(c,tone((14,9,10)),front*line(q,.011))
    c = mix(c,tone((126,23,13)),.78*eye*line(q,.012))
    fire = ss(.47,.86,C[:,0])
    c = mix(c,tone((255,65,13)),np.maximum(fire*.34,line(q,.0042)*eye))
    c = mix(c,tone((255,195,68)),line(q+.001,.0035)*eye*ss(.064,.042,x))
    glow = z-1.636-.874*x+.005*np.cos(x*106)
    c = mix(c,tone((179,45,14)),.93*front*line(glow,.004)*ss(.005,.015,x))
    c = mix(c,tone((254,127,34)),.75*front*line(glow,.0028)*ss(.046,.019,x))
    jaw = z-1.603-.98*x
    c = mix(c,tone((8,7,9)),front*line(jaw,.011))
    c = rim(c,jaw+.032,.0025,.78*front)
    c = mix(c,tone((189,182,173)),.64*line(x,.0025)*front*ss(1.663,1.649,z))
    c = mix(c,tone((201,193,185)),.73*front*line(glow+.008,.0033))
    c = mix(c,tone((159,150,145)),.76*line(x,.004)*front*ss(1.667,1.643,z))
    # 首の後ろまで回る面頬の継ぎ目。
    for edge in (1.635,1.675,1.709):
        c = rim(c,z-edge-.39*x,.0036,ss(.0,.06,y))
    return c


def plate_paint(part,P,N,noise):
    x,y,z=P.T
    c = iron(P,N,noise)
    if part=='cuirass':
        c *= .89
        front = ss(.017,-.085,y)
        for peak,s in [(1.157,.066),(1.204,.115),(1.253,.24),(1.303,.39),(1.349,.5)]:
            c = rim(c,z-peak+s*x,.0055,front)
        c = mix(c,tone((171,168,162)),.25*line(x,.002)*front)
        seam = z-1.388+.16*x+.93*np.maximum(0,x-.119)
        c = rim(c,seam,.005,front)
        c = mix(c,tone((132,127,124)),.25*ss(.004,.02,seam)*front)
        c = rim(c,x-.061-.76*(z-1.385),.003,front*ss(1.367,1.391,z))
        c = rivet(c,x-.089,z-1.403,.007,front)
        return rivet(c,x-.163,z-1.336,.005,front)
    if part=='waist':
        mask = ss(-.112,-.139,y)
        c *= (.45+.47*mask+.38*ss(.157,.194,x))[:,None]
        for h in (1.123,1.096,1.057,1.018,.984):
            c = rim(c,z-h+.22*x,.004,.35+.6*mask)
        c = rim(c,x-.049-.32*(z-1.071),.0028,mask)
        c = rivet(c,x-.055,z-1.075,.011,mask)
        return rivet(c,x-.036,z-1.018,.004,mask)
    if part.startswith('pad'):
        front = ss(.02,.098,abs(y))
        c *= .75
        c = rim(c,z-1.473+.072*ss(.33,.154,x),.005,.91*front)
        for v in (.168,.219,.274):
            d = x-v-.25*(z-1.485)+.011*np.cos(z*39)
            c = rim(c,d,.005,.98*front)
            c = mix(c,tone((21,19,22)), .51*line(d-.009,.006,.009)*front)
        c = mix(c,tone((177,169,163)), .16*ss(1.48,1.536,z)*front)
        c = mix(c,tone((208,204,199)),.75*line(x-.193-.27*(z-1.49),.009,.011)*ss(1.461,1.514,z)*front)
        c = rim(c,z-1.483-.076*(x-.28),.0034,.84*front)
        c = rivet(c,x-.20,z-1.507,.006,front)
        return rivet(c,x-.25,z-1.419,.006,front)
    if part.startswith(('arm','bracer')):
        a,b,d = (LS,LE,LW) if part[-1]=='L' else (SH,EL,WR)
        fore = part.startswith('bracer')
        if fore:
            a,b = b,d
        q = (P-a)@unit(b-a)/np.linalg.norm(b-a)
        u = x - a[0] - q*(b[0]-a[0])
        c *= (.72+.28*ss(.02,.19,q)*ss(1.04,.84,q))[:,None]
        if fore:
            for v in (.09,.295,.485,.68,.915):
                c = rim(c,.28*(q-v)+.32*u,.0035)
            c = mix(c,tone((166,163,160)), .49*line(u+.009,.01,.014)*ss(.04,.16,q))
            c = rim(c,u-.025+.011*q,.004)
            c = rim(c,u+.031-.012*q,.0035)
            c = rivet(c,u-.031+.017*q,.28*((q+.02)%.205-.104))
        else:
            for v in (.285,.47,.655,.84,.96):
                c = rim(c,.29*(q-v)-.31*u+.015,.004)
            c = mix(c,tone((154,149,143)),.55*line(u-.015,.013,.015)*ss(.14,.59,q))
            c = mix(c,tone((21,19,20)),.68*ss(.88,1,q))
        return c
    if part=='fist':
        a,b=(P-PALM)@AX,(P-PALM)@UP
        c = rim(c,(a+.065)%.026-.013,.002,.81*ss(-.018,.03,b))
        return rim(c,b-.017,.002,.63)
    if part=='hand':
        c *= 1.26
        a,b,d = ((P-LW)@TURN).T
        c = rim(c,d+.064+.19*abs(b),.0035)
        c = rim(c,(b+.05)%.025-.0125,.0024,ss(-.053,-.08,d))
        return rim(c,d+.107,.002)
    x = x+inset(z)
    sign = 1 if part[-1]=='L' else -1
    y = y - sign*(STEP if part.startswith('boots') else stride(z))
    front = ss(.035,-.046,y)
    if part.startswith('thigh'):
        u = x-.099
        c *= (.62+.56*front)[:,None]
        c = mix(c,tone((27,25,25)),ss(.929,.972,z-.74*u))
        c = mix(c,tone((157,153,150)), .27*line(u+.016,.022,.031)*front*ss(.97,.892,z))
        for i,h in enumerate((.714,.776,.837,.895,.938)):
            d = z-h-(.395+.039*i)*u+.075*abs(u)
            c = rim(c,d,.004,.85*front)
            c = rivet(c,x-.038,d-.018,.0056,front)
        c = mix(c,tone((184,176,169)),.34*line(u,.0035)*front)
        return rim(c,z-.732+.54*abs(u),.006)
    if part.startswith('greave'):
        u=x-(.062+.028*ss(.203,.635,z))
        for h in (.224,.299,.388,.468,.529,.577,.627,.675):
            d = z-h + (.54 if h<.28 else -.53)*abs(u)
            c = rim(c,d,.0045,.85)
        c = mix(c,tone((174,169,164)),.26*line(u,.0024)*front)
        c = mix(c,tone((142,138,139)),.46*line(u,.01,.021)*(1-front)*ss(.20,.43,z))
        c = rivet(c,u-.061,z-.557,.006)
        return c*(1.12-.41*ss(.565,.623,z))[:,None]
    u = abs(x-.063)
    c = mix(c,tone((20,18,19)),ss(.023,.017,z))
    c = mix(c,tone((194,190,186)),.52*line(u,.005)*front*ss(.021,.034,z))
    for h in (.056,.081,.113,.156,.199):
        c = rim(c,z-h+.54*u-.19*np.minimum(0,y+.083),.006,.65+.35*front)
    return mix(c,tone((31,27,26)),ss(.008,0,z)*line((y%.036)-.018,.003))


def paint(part,P,N,C,noise):
    if part in ('padding','neck','joint','wrist'):
        return C
    if part in ('blade','grip','ties','guard','pivot'):
        return sword_paint(part,P,N,noise)
    if part in (*HEMS,'collar'):
        return cloth_paint(part,P,N,noise)
    if part in ('mask','fangs','horns'):
        return mask_paint(part,P,N,C,noise)
    return plate_paint(part,P,N,noise)


def detail(part,HP,HN,Scales,noise):
    rough = {'cape':.94,'mantle':.94,'cowl':.93,'collar':.91,'padding':.91,
             'blade':.59,'grip':.58,'ties':.83,'joint':.81,'mask':.46}.get(part,.44)
    def sample(P):
        if part in HEMS:
            x,y,z=P.T
            w = cowl_fold(x,z) if part=='cowl' else folds(x,z)
            h = .0059*w+.0011*noise(P*[145,135,76])
        elif part=='blade':
            v = (P-PALM)@UP
            h = noise(P*128)*(.00033+.00136*ss(.078,.061,abs(v)))
        elif part=='collar':
            h = .0016*noise(P*94)
        else:
            h = .00076*noise(P*99)
        return h,np.ones(len(P)),np.full(len(P),.5),np.full(len(P),rough)
    return sample
