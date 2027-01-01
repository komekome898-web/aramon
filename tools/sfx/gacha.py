"""ガチャの音を焼く: python3 tools/sfx/gacha.py <sfx-kit の sounds フォルダ> [名前,名前…] [--out フォルダ]
   焼いた物は audio/gacha/*.mp3。時刻は gacha_fx.js の GFX_T と同じ意味(変えたら両方直す)。"""
import sys; from dsp import *
KIT = sys.argv[1]; args = [a for a in sys.argv[2:] if not a.startswith('--')]; OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'audio/gacha'
ONLY = args[0].split(',') if args and args[0] != OUT else None
kit = lambda n: load(f'{KIT}/{n}.wav')
def master(x, band=(0, 0, 2), push=6, ceil=-1.5, thr=-17): x = hp(x, 38); band = (band[0] - 4, band[1] + .5, band[2]); x = multiband(norm(x, -3), band, thr); x = drive(norm(x, -2), 1.35, .5); return limit(norm(x, 0)*db(push), ceil)
def fade(x, s): n = N(s); x = x.copy(); x[-n:] *= np.linspace(1, 0, n)[:, None]**1.5; return x
# ---- 素になる打撃・鳴り ----
def boom(f0=150, f1=44, s=1.3, d=.34):                       # 腹に来る低音。小さなスピーカーでも聞こえるよう倍音を足す
    t = T(s); x = np.sin(phase(f1 + (f0 - f1)*np.exp(-t*26)))*env(len(t), .001, d*.55); k = np.sin(phase(f0*1.1 + f0*3.4*np.exp(-t*60)))*env(len(t), .0006, .05 + d*.12); return hp(drive(st(x)*.62 + st(k)*.75, 2.4, .7), 42) + bp(noise(s), 700, 4200)*env(len(t), .0004, .020)[:, None]*2.2
def crash(s=3.0, g=1.0): return midi([('drum:0', [(0, 49, 4, 118), (0, 57, 4, 100)])], 120, s)*g
def taiko(v=127): a = midi([(116, [(0, 36, 2, v), (0, 43, 2, v), (.02, 31, 2, v)])], 120, 2); b = midi([(47, [(0, [38, 45], 2, v)])], 120, 2.5); n = max(len(a), len(b)); return pad(a, n/SR)*1.4 + pad(b, n/SR)
def chime(f, s, d=.8, bright=1.0):                           # 金属の棒の鳴り(棒の倍音 1 : 2.76 : 5.40)を左右で少しずらして重ねる
    t = T(s); o = np.zeros((len(t), 2))
    for r, a, k in ((1, 1, 1), (2.756, .62*bright, .62), (5.404, .34*bright, .36), (8.93, .13*bright, .2)):
        if f*r > 17000: continue
        for c, dt in ((0, -.0011), (1, .0011)): o[:, c] += a*np.sin(2*np.pi*f*r*(1 + dt)*t + c*.7)*np.exp(-t/(d*k))
    return o*env(len(t), .0008, 99)[:, None]
def coins(n, s, seed=1, lo=2100, hi=5200):                   # 硬貨の雨
    r = np.random.default_rng(seed); o = np.zeros((N(s + .6), 2))
    for i in range(n): put(o, chime(lo*(hi/lo)**r.random(), .35, .05 + .12*r.random(), 1.3), s*r.random()**1.25, .10 + .16*r.random(), r.uniform(-.9, .9))
    return o
def kyuin(top=2349.3, up=.27, hold=1.5):                     # 「キュイーン」: 金属の鳴りが曲がりながら駆け上がり、頂点で震えながら輝き続ける
    s = up + hold; t = T(s); p = np.clip(t/up, 0, 1); f = top*2**(-1.55*(1 - p**1.7)); o = np.zeros((len(t), 2)); vib = 1 + .0028*np.sin(2*np.pi*6.2*t)*np.clip((t - up)*4, 0, 1)
    for r, a in ((1, 1.0), (1.4983, .46), (2.0, .50), (2.756, .62), (4.02, .24), (5.404, .15)):
        for c in (0, 1):
            for dt in (-.0021, .0017): g = f*r*(1 + dt*(1 if c else -1))*vib; o[:, c] += a*.5*np.sin(phase(g) + rng.random()*6)*(g < 16000)
    trem = 1 - .30*(t > up)*(.5 + .5*np.sign(np.sin(2*np.pi*15.5*(t - up))))*np.clip(1 - (t - up)/1.2, 0, 1); trem = lp(trem[:, None], 220)[:, 0]
    amp = (.25 + .75*p**1.2)*np.where(t < up, 1, .46 + .54*np.exp(-(t - up)/.28))*np.clip((s - t)/.5, 0, 1)
    o = o*(trem*amp)[:, None]; o = drive(o*.5, 2.2, .45); w = np.stack([saw(f*.5*(1 + d), len(t)) for d in (-.006, .006)], 1)*(amp*(.15 + .25*(t < up)))[:, None]; return o + hp(w, 700)*.5
def brass(ch, s, v=118, low=True):                           # 金管の一撃(下の段まで厚く)
    b = s*2; return midi([(61, [(0, ch, b, v)]), (56, [(0, [ch[-1], ch[-1] + 5 if False else ch[-1]], b, v)]), (57, [(0, [c - 12 for c in ch], b, v)]), (60, [(0, [ch[0] - 12, ch[1] - 12], b, v)]), (55, [(0, ch[0], .8, 110), (0, ch[0] + 12, .8, 96)])], 120, 1.2)
def gliss(a, b, s, v=100, prog=46, scale=(0, 2, 4, 6, 7, 9, 11)):    # 駆け上がり(ハープ・鉄琴)
    ns = [p for p in range(a, b + 1) if (p - 50)%12 in scale]; k = len(ns); return midi([(prog, [(i/k*s*2, n, .5, v*(.6 + .4*i/k)) for i, n in enumerate(ns)])], 120, 1.0)
D = [62, 66, 69, 74]                                         # ニ長調の主和音
def suck(s=.7): x = crash(3.0)[:N(s)][::-1]; return hp(x, 300)*(np.linspace(0, 1, len(x))**2)[:, None]
# ---- 焼く物 ----
def finale():
    """確定の一幕。0秒=「キュイン」の始まり、光=L。区切りは gacha_fx.js の GFX_F と同じ値(光からの秒数)。
    大写し .0 → 引く .50 → 文字が当たる .74 → 止まる 1.50 → 解放 2.60 → 3連打 3.60/3.88/4.16 → 着地 4.50 → 獲得画面 6.00"""
    L = .30; H, STOP, GO, HITS, LAND, E = L + .74, L + 1.50, L + 2.60, [L + x for x in (3.60, 3.88, 4.16)], L + 4.50, L + 6.00
    B = lambda: np.zeros((N(E + 1.6), 2)); o = B(); dry = B()                                # 前半(止まるまで)
    put(o, kyuin(2349.3, .28, 1.3), .0, .60); put(o, hp(suck(.34), 500), -.02, .5); put(dry, boom(170, 52, 1.0, .26), L, .6); put(o, crash(2.5), L, .5); put(o, coins(22, .5, 4), L, .5)
    put(o, suck(.5), H - .5, .8); put(dry, boom(190, 40, 1.6, .42), H, 1.0); put(dry, taiko(), H, 1.1); put(dry, kit('cinematic-hits/cinematic-slam-big'), H, .5); put(o, kit('cinematic-hits/cinematic-metal-big'), H, .24)
    put(o, brass(D, .9), H, 1.2); put(o, midi([(52, [(0, [62, 69, 74, 78], 2, 118)]), (48, [(0, [50, 62, 69, 74, 81], 2, 112)])], 120, .6), H, .85); put(o, crash(2.4), H, .9); put(o, coins(60, .7, 9), H + .04, .8); put(o, gliss(74, 98, .55, 118, 9), H + .06, .8)
    for p, a in ((50, .5), (62, .5), (66, .36), (69, .4), (74, .42), (78, .26)): n = N(1.1); put(o, supersaw(440*2**((p - 69)/12), 1.1)*env(n, .004, .4, .2)[:, None], H, a*.55)
    a = verb(o, 1.9, .30)[:len(o)] + verb(dry, .9, .12)[:len(o)]; c = np.ones(len(a)); i = N(STOP); c[i:] = np.exp(-np.arange(len(a) - i)/SR/.004); a = master(wide(a, 1.25), (1, 0, 4.5), 8)*c[:, None]
    # 止まる: 電源が落ちる音 → 何も無い部屋の鳴り → 遠い鼓動1回 → 空気が吸い込まれる
    o = B(); dry = B(); t = T(.5); f = 1900*np.exp(-t*9) + 40; put(dry, drive(st(np.sin(phase(f) + 2.2*np.sin(phase(f*.503)))*np.exp(-t/.13)), 2.4, .7), STOP, .7); put(dry, hp(noise(.04), 1800)*env(N(.04), .0003, .008)[:, None], STOP, 3.0); put(dry, kit('mechanical/mechanical-switch-heavy'), STOP, 1.1); put(dry, boom(190, 36, 1.2, .2), STOP, .8)
    tail = hp(pad(midi([(14, [(0, [50, 57], 3, 90)])], 120, 1.0), 1.1), 90); put(o, tail, STOP + .02, .35); put(dry, lp(boom(150, 62, .5, .12), 1400), STOP + .62, .55); s = verb(o, 2.4, .6)[:len(o)] + verb(dry, 2.2, .18)[:len(o)]; s = master(s, (0, 1, 3), 3)*.62
    o = B(); put(o, suck(.42), GO - .42, 1.0); put(o, hp(noise(.3), 900)*(np.linspace(0, 1, N(.3))**3)[:, None], GO - .3, .7); s += master(o, (0, 0, 2), 2)*.8; c = np.ones(len(s)); i = N(GO); c[i - N(.012):i] = np.linspace(1, 0, N(.012)); c[i:] = 0; s *= c[:, None]
    # 解放から着地: 爆発 → 太鼓の連打と金管がせり上がる → 3回の一撃 → 一瞬の空白 → 全部
    o = B(); dry = B(); put(dry, boom(215, 38, 1.6, .45), GO, 1.1); put(dry, kit('cinematic-hits/cinematic-slam-big'), GO, .9); put(o, crash(3), GO, 1.0); put(o, kyuin(1760, .16, .9), GO - .02, .55); put(dry, hp(noise(.7), 1500)*env(N(.7), .0004, .11)[:, None], GO, 1.0)
    bpm = 60/.14/1.0; k = 7; rif = [62, 65, 69, 62, 65, 69, 72]                              # .14秒きざみ=3連打(.28)のちょうど半分
    put(dry, midi([(116, [(i*.28*1.0, 38 + (i%3), .2, 90 + 5*i) for i in range(k)]), (47, [(i*.14, [38, 45][i%2], .12, 74 + 3*i) for i in range(2*k)]), ('drum:0', [(i*.07 + .98, 38, .05, 50 + 5*i) for i in range(14)] + [(i*.28, 36, .1, 120) for i in range(k)])], 60, .3), GO + .02, 1.0)
    put(o, midi([(61, [(i*.14, [p, p + 12], .12, 100 + 3*i) for i, p in enumerate(rif)]), (48, [(i*.07, rif[i//2] + 12, .07, 84 + 2*i) for i in range(14)]), (38, [(i*.14, 38, .12, 110) for i in range(k)])], 60, .3), GO + .01, 1.15)
    t = T(1.0); p = t; put(o, supersaw(146.8*2**(p*1.0), 1.0, 9, .012, (300, 9000))*(.25 + .75*p**1.6)[:, None]*env(len(t), .01, 9)[:, None], GO, .5)
    for j in range(16): q = .06*j; d = float(rng.uniform(.02, .06)); z = bp(noise(d), 1400 + 900*(j%3), 9500)*np.sign(np.sin(2*np.pi*(90 + 30*(j%4))*T(d)))[:, None]; put(dry, z, GO + .1 + q, .30, (-1)**j*.85)          # 柱を走る電気
    for j, (at, ch) in enumerate(zip(HITS, ([62, 65, 69], [64, 67, 72], [66, 69, 74]))):
        v = .78 + .14*j; put(dry, boom(200 + 12*j, 46, 1.0, .2), at, v); put(dry, taiko(), at, v*.9); put(dry, kit('impacts/impact-deep-hard'), at, .6); put(o, brass([c + 12*(j == 2) for c in ch], .22), at, 1.15*v); put(o, midi([(55, [(0, [c for c in ch], .5, 127)])], 120, .5), at, 1.0*v); put(o, chime(1174.7*2**([0, 2, 4][j]/12), .6, .22, 1.3), at, .30); put(o, crash(1.2), at, .35 + .1*j); put(dry, bp(noise(.16), 500, 6000)*(np.linspace(0, 1, N(.16))**2)[:, None], at - .16, .55)
    put(o, suck(.30), LAND - .31, .8); DD = [62, 66, 69, 74, 78]; put(o, kyuin(2793.8*2**(-2/12)*1.0595**0, .10, 1.9), LAND - .10, .62)
    put(dry, boom(220, 38, 1.8, .5), LAND, 1.2); put(dry, taiko(), LAND, 1.25); put(dry, kit('cinematic-hits/cinematic-slam-big'), LAND, .8); put(o, kit('cinematic-hits/cinematic-metal-big'), LAND, .3); put(o, crash(3.2), LAND, 1.1); put(o, coins(170, 1.5, 51), LAND, .85); put(o, gliss(62, 98, .5, 120, 46), LAND + .03, .9); put(o, gliss(74, 101, .5, 120, 9), LAND + .05, .8)
    put(o, brass(DD[:4], .55), LAND, 1.25); put(o, midi([(52, [(0, [62, 69, 74, 78, 81], 3.0, 122)]), (48, [(0, [50, 62, 69, 74, 81, 86], 3.0, 116)])], 120, .5), LAND, .95)
    for q, a2 in ((50, .5), (62, .5), (66, .4), (69, .42), (74, .45), (78, .32), (81, .26)): n = N(1.5); put(o, supersaw(440*2**((q - 69)/12), 1.5)*env(n, .004, .6, .5)[:, None], LAND, a2*.6)
    r0 = LAND + .55; W = E - r0; n = 15; step_ = W/5                                          # 獲得の曲へ5段で駆け上がる
    put(dry, midi([('drum:0', [(i/n*W, 38, .05, 60 + 66*i/n) for i in range(n)]), (47, [(i/n*W, 45, .08, 64 + 56*i/n) for i in range(n)])], 60, .2), r0, 1.05)
    put(o, midi([(61, [(i*step_, c, step_*.9, 104 + 5*i) for i, c in enumerate(([66, 69, 74], [67, 71, 76], [69, 73, 78], [71, 74, 79], [73, 76, 81]))]), (56, [(i*step_, c, step_*.9, 104 + 5*i) for i, c in enumerate((86, 88, 90, 91, 93))]), (48, [(i*step_/2, c, step_*.5, 100 + 2*i) for i, c in enumerate((74, 78, 76, 79, 78, 81, 79, 83, 81, 85))])], 60, .2), r0, 1.15); put(o, suck(.8), E - .8, .9)
    b = verb(o, 1.7, .26)[:len(o)] + verb(dry, .9, .12)[:len(o)]; b = ride(master(wide(b, 1.25), (1, 0, 4.5), 8), [(0, 0), (GO - .002, 0), (GO + .12, -1), (GO + .3, -5), (HITS[0] - .12, -2.5), (HITS[0] - .03, -14), (HITS[0] - .004, -14), (HITS[0], -1.5), (HITS[0] + .1, -3), (HITS[1] - .03, -13), (HITS[1] - .004, -13), (HITS[1], -1), (HITS[1] + .1, -3), (HITS[2] - .03, -13), (HITS[2] - .004, -13), (HITS[2], -.5), (HITS[2] + .14, -3), (LAND - .05, -20), (LAND - .004, -20), (LAND, 0), (LAND + .2, -1), (LAND + .6, -4), (E - .05, 0), (E + 2, 0)])
    c = np.ones(len(b)); i = N(E); c[i:] = np.exp(-np.arange(len(b) - i)/SR/.16); return fade(limit(a + s + b*c[:, None], -1.5), .3)
def jackpot():
    """獲得画面の曲。172拍・8小節を3回演奏し、2回目の1周ぶんを繰り返す(継ぎ目に残響が入っているので切れ目が出ない)"""
    bpm = 172; B = 60/bpm; bars = 8; R = 3
    CH = [(55, [67, 71, 74]), (57, [69, 73, 76]), (54, [66, 69, 73]), (59, [66, 71, 74]), (52, [67, 71, 76]), (57, [69, 73, 76]), (50, [66, 69, 74]), (57, [67, 73, 76])]
    MEL = [[(74, .5), (79, .5), (83, .75), (81, .75), (83, .5), (86, 1)], [(85, .75), (83, .75), (81, .5), (76, 1), (81, .5), (85, .5)], [(81, .75), (78, .75), (85, 1), (83, .5), (81, 1)], [(83, 1.5), (78, .5), (83, .5), (85, .5), (86, 1)],
           [(88, .75), (86, .75), (83, .5), (79, 1), (83, .5), (86, .5)], [(85, .75), (86, .75), (88, 1.5), (85, .5), (81, .5)], [(90, 1.5), (88, .5), (86, 1), (81, 1)], [(83, .5), (85, .5), (86, .5), (88, .5), (90, .5), (91, .5), (93, 1)]]
    lead, harm, lo, bass, arp, stabs, hats, kicks, snares = [], [], [], [], [], [], [], [], []
    for r in range(R):
        for b in range(bars):
            at = (r*bars + b)*4; root, ch = CH[b]; x = at
            for p, d in MEL[b]: lead.append((x, p, d*.92, 122)); h = max((q + 12*k for q in ch for k in (0, 1) if q + 12*k < p - 2), default=p - 5); harm.append((x, h, d*.92, 104)); lo.append((x, p - 12, d*.92, 110)); x += d
            for i in range(8): bass.append((at + i*.5, root - 12 + (12 if i%2 else 0), .42, 118 if i%2 == 0 else 100))
            for i in range(16): arp.append((at + i*.25, [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 24 if i%8 > 3 else ch[1] + 12][i%4], .24, 100 if i%4 == 0 else 80))
            for q, d in ((0, .6), (.75, .5), (1.5, .6), (2.5, .5), (3.25, .6)): stabs.append((at + q, ch, d*.8, 112))
            kicks += [at, at + 1, at + 2, at + 3] + ([at + 2.5] if b%2 else []); snares += [at + 1, at + 3] + ([at + 3.5, at + 3.75] if b in (3, 7) else [])
            hats += [(at + i*.5 + (.25 if i%2 else 0)*0, 46 if i%2 else 42, .2, 96 if i%2 else 84) for i in range(8)]
    L = R*bars*4*B + 1.5; P = lambda tr: pad(midi(tr, bpm, 1.5), L)
    br = P([(61, lead + lo), (56, lead), (57, lo)]); hr = P([(61, harm), (60, stabs)]); gl = P([(9, [(a, p + 12 if p < 84 else p, d, v) for a, p, d, v in lead]), (14, [(a, p, d, 84) for a, p, d, v in lead])]); ar = P([(11, arp), (46, [(a, p - 12, d, v) for a, p, d, v in arp])])
    bs = P([(38, bass), (36, bass)]); sx = P([(48, [(r*32 + b*4, [c - 12 for c in CH[b][1]] + CH[b][1], 3.9, 96) for r in range(R) for b in range(bars)])]); hi = P([('drum:16', hats + [(r*32 + q, 49, 2, 112) for r in range(R) for q in (0, 16)])]); dr = P([('drum:16', [(a, 36, .3, 127) for a in kicks] + [(a, 40, .3, 122) for a in snares] + [(a, 39, .3, 100) for a in snares] + [(a, 54, .2, 74) for a in [i*.5 for i in range(R*64)]])])
    sy = np.zeros((N(L), 2)); ld = sy.copy(); k = sy.copy(); bo = boom(165, 50, .5, .13)
    for a, c, d, v in stabs:
        for p in c: n = N(d*B + .12); put(sy, supersaw(440*2**((p - 69)/12), d*B + .12)*env(n, .003, .09, d*B*.8)[:, None], a*B, .24)
    for a, p, d, v in lead: n = N(d*B + .08); put(ld, supersaw(440*2**((p - 69)/12), d*B + .08, 7, .008, (900, 12000))*env(n, .004, .06, d*B*.9)[:, None], a*B, .42)
    for a in kicks: put(k, bo, a*B, .8)
    beats = [a*B for a in kicks]; music = br*1.15 + hr*.75 + sx*.55 + sy*.8 + ld*.62; music = duck(shelf(hp(music, 170), 3500, 5), beats, .38, .10)
    top = gl*.85 + ar*.55 + hi*.75; low = duck(drive(bs*1.6, 2.2, .6), beats, .5, .09)
    o = verb(music, 1.3, .20)[:N(L)] + verb(shelf(top, 5000, 4), 1.1, .20)[:N(L)] + low*.48 + verb(dr*1.6, .6, .12)[:N(L)] + k*.40; o = master(wide(o, 1.2), (-1, 0, 6), 7.5, -1.5, -19)
    one = bars*4*B; i = N(one); return fade(np.concatenate([o[:i*2 + N(.6)]]), .05)           # 0〜1周=入り、1周〜2周=繰り返す所
def spin():
    """回し始め。0=押した瞬間、2.4=光の柱。石の重さ・速くなる風切り・弦と太鼓の盛り上がり"""
    o = np.zeros((N(3.9), 2)); dry = o.copy(); t = T(2.4); p = t/2.4; put(dry, kit('mechanical/mechanical-switch-heavy'), 0, 1.1); put(dry, boom(140, 55, .6, .12), 0, .7); put(dry, kit('impacts/impact-heavy-hard'), .0, .7)
    ph = np.cumsum(2.0 + 17*p**2)/SR; puls = (.5 + .5*np.cos(2*np.pi*ph))**3; w = bp(noise(2.4), 250, 900)*(1 - p)[:, None] + bp(noise(2.4), 900, 5200)*(p**1.3)[:, None]; put(o, w*((.25 + .75*puls)*(.15 + .85*p**1.4))[:, None], 0, 1.15)
    put(dry, bp(noise(2.4), 60, 240)*((.3 + .7*puls)*(.35 + .5*p))[:, None], 0, 1.3)
    k = 0; last = -1                                            # 刻み: 石が1回まわるたびに、鉄琴が高くなっていく
    for i in range(len(ph)):
        if int(ph[i]*2) != last: last = int(ph[i]*2); q = i/len(ph); put(o, chime(587.3*2**([0, 2, 4, 7, 9][k%5]/12 + k//5*.5 if k < 20 else 2.0), .22, .06, 1.2), i/SR, .05 + .12*q, .5*(-1)**k); k += 1
    n = 34; put(dry, midi([(47, [(4.8*(i/n)**.86, [38, 45][i%2], .2, 24 + 92*(i/n)**1.6) for i in range(n)])], 120, .2), 0, .9); put(o, midi([(44, [(1.2, [50, 57, 62], 3.5, 86)]), (48, [(3.0, [62, 69, 74], 1.75, 84)])], 120, .1)*(np.clip(np.arange(N(2.475))/N(2.4), 0, 1)**1.8)[:, None] if False else pad(midi([(44, [(1.2, [50, 57, 62], 3.5, 100)]), (48, [(3.0, [62, 69, 74], 1.75, 96)])], 120, .1), 2.4)*(p**1.7)[:, None], 0, 1.1)
    put(o, supersaw(73.4*2**(p*2), 2.4, 9, .012, (300, 7000))*(p**2.2)[:, None], 0, .55); put(o, suck(1.0), 1.4, .8)
    put(dry, boom(170, 46, 1.3, .32), 2.4, .95); put(dry, taiko(), 2.4, .9); put(o, crash(2.4), 2.4, .75); put(o, coins(30, .8, 2), 2.42, .5)
    m = verb(o, 1.5, .24)[:len(o)] + verb(dry, .8, .14)[:len(o)]; return fade(ride(master(wide(m, 1.2), (0, 0, 4), 7), [(0, 0), (.3, -3), (.6, -8), (1.3, -6), (2.0, -4), (2.34, -2), (2.37, -12), (2.395, -12), (2.4, 0), (4, 0)]), .5)
def step(i):
    """色が1段上がる音(1=銀 2=金 3=虹)"""
    c = [[69, 74, 78], [71, 76, 81], [74, 81, 86]][i - 1]; o = np.zeros((N(2.2), 2)); put(o, midi([(9, [(0, [p + 12 for p in c], 1, 118)]), (14, [(0, c, 2, 104)]), (61, [(0, c, .5 + .2*i, 92 + 8*i)]), (48, [(0, c, 1, 90)])], 120, 1.2), 0, 1.1); put(o, boom(190, 62, .6, .12), 0, .35 + .15*i); put(o, crash(1.6), 0, .16 + .12*i); put(o, coins(6 + 12*i, .35, i + 20), 0, .6)
    if i == 3: put(o, kyuin(1760, .12, .8), 0, .4); put(o, gliss(74, 98, .4, 110, 9), .04, .7)
    return fade(master(verb(wide(o, 1.25), 1.4, .28)[:N(2.2)], (-2, 0, 4), 5), .4)
def orb(r):
    """玉が着く音。高さは再生の速さで変える。r=0 普通 / 1 SR以上"""
    o = np.zeros((N(1.0 if r == 0 else 2.0), 2)); put(o, midi([(9, [(0, 86, 1, 120)]), (8, [(0, 86, 1, 116)]), (12, [(0, 74, .5, 120)]), (11, [(0, 74, .6, 110)])], 120, .8), 0, 1.3); put(o, kit('foley/foley-glass-touch'), 0, .35); put(o, kit('impacts/impact-light-hard'), 0, .8); put(o, boom(260, 110, .2, .03), 0, .30)
    if r: put(o, midi([(61, [(0, [74, 78, 81], .7, 112)]), (9, [(.0, 86, 1, 110), (.12, 90, 1, 112), (.24, 93, 1, 116), (.36, 98, 1, 120)]), (46, [(.06*i, p, .5, 110) for i, p in enumerate((74, 78, 81, 86, 90, 93, 98))])], 120, 1.0), 0, 1.0); put(o, coins(34, .7, 6), 0, .7); put(o, crash(1.6), 0, .3); put(o, boom(190, 58, .7, .14), 0, .55)
    return fade(master(verb(wide(o, 1.2), 1.2, .22)[:len(o)], (-2, 0, 3), 4 if r == 0 else 6), .3)
def freeze():
    """0=画面が消える / .80=鼓動 / 光は 1.35。「ブツッ」と電気が落ち、部屋の鳴りだけが残る"""
    o = np.zeros((N(1.9), 2)); dry = o.copy(); t = T(.34); f = 3400*np.exp(-t*13) + 48; x = np.sin(phase(f) + 2.4*np.sin(phase(f*.503)))*np.exp(-t/.10); put(dry, drive(st(x), 2.5, .7), 0, .8); put(dry, hp(noise(.05), 1800)*env(N(.05), .0003, .009)[:, None], 0, 3.4); put(dry, kit('mechanical/mechanical-switch-heavy'), 0, 1.0)
    put(dry, boom(210, 36, 1.4, .30), .01, 1.0); put(o, kit('digital/digital-power-down'), 0, .5); t2 = T(1.3); hum = np.sin(2*np.pi*55*t2) + .5*np.sin(2*np.pi*110*t2) + .3*np.sin(2*np.pi*165.3*t2); put(o, st(hum*np.exp(-t2/.35)), .03, .10)
    for a, g in ((.80, 1.0), (.97, .72)): put(dry, lp(boom(150, 62, .5, .12), 1400), a, g*1.3); put(dry, lp(taiko(110)[:N(.5)], 500)*env(N(.5), .001, .09)[:, None], a, g*.8)
    return fade(master(verb(o, 1.8, .4)[:len(o)] + verb(dry, 2.2, .20)[:len(o)], (0, 2, 4), 6), .3)
def broken():
    """0=乱れ始め / 1.00・1.36・1.72=ひび / 2.10=割れる"""
    o = np.zeros((N(3.8), 2)); dry = o.copy(); r = np.random.default_rng(11); src = pad(spin(), 3.9)[N(1.2):N(2.38)]; t = 0
    while t < .94:                                              # 直前の音を細かく切って、つまずかせる(本当に処理が詰まった音に似せる)
        d = r.choice([.028, .042, .060, .09]); k = int(r.integers(2, 5)); i = r.integers(0, len(src) - N(d)); g = src[i:i + N(d)].copy(); g = np.round(g*(9 if r.random() < .5 else 40))/(9 if r.random() < .5 else 40); g[:40] *= np.linspace(0, 1, 40)[:, None]; g[-40:] *= np.linspace(1, 0, 40)[:, None]
        for j in range(k):
            if t < .94: put(dry, speed(g, [1, 1, .5, 1.5, 2][int(r.integers(0, 5))]), t, .55 + .35*t, r.uniform(-.7, .7)); t += d
        t += r.choice([0, 0, .03])
    for n, a, g in (('corrupt', .05, .8), ('interference', .35, .7), ('glitch-clear', .2, .8), ('glitch-clear', .7, .9), ('static', .5, .4)): put(dry, kit('digital/digital-' + n)[:N(.95 - a)], a, g)
    ice = lambda s, q: sum((put(np.zeros((N(.5), 2)), bp(noise(.03), 1800 + 900*j, 9000)*env(N(.03), .0002, .004)[:, None], float(r.random())*.16*q, 1.5*float(r.random()), r.uniform(-1, 1)) for j in range(s)), np.zeros((N(.5), 2)))
    for i, a in enumerate((1.00, 1.36, 1.72)): put(dry, boom(200 - 20*i, 50 - 5*i, 1.0, .16 + .07*i), a, .75 + .15*i); put(dry, kit('impacts/impact-deep-hard'), a, .7); put(dry, hp(noise(.12), 1500)*env(N(.12), .0003, .018 + .01*i)[:, None], a, 1.7); put(dry, ice(6, 1 + i), a, .9); put(o, kit('foley/foley-glass-slide')*.5 if i == 2 else kit('foley/foley-glass-touch'), a, .6); put(o, coins(5 + 6*i, .2, 30 + i, 2500, 7000), a, .5)
    b = 2.10; put(dry, boom(210, 38, 1.5, .40), b, 1.0); put(dry, kit('cinematic-hits/cinematic-slam-big'), b, .8); put(dry, hp(noise(.9), 1900)*env(N(.9), .0004, .13)[:, None], b, 1.35)
    sh = np.zeros((N(1.6), 2))                                 # ガラスの破片: 大きい片から小さい片へ
    for i in range(150): q = r.random()**1.7; put(sh, chime(1700*(4.2**r.random())*(1 + q), .5, .03 + .16*r.random()*(1 - q*.5), 1.6), q*1.1, .07 + .22*(1 - q)*r.random(), r.uniform(-1, 1))
    put(o, sh, b, 1.3); put(o, crash(2.4), b, .6); m = verb(o, 1.5, .25)[:len(o)] + verb(dry, .8, .12)[:len(o)]; return fade(ride(master(wide(m, 1.25), (0, 0, 3.5), 7), [(0, -5), (.94, -2), (.97, -20), (.995, -20), (1.0, -2), (1.1, -4), (1.3, -11), (1.355, -14), (1.36, -1), (1.46, -3), (1.66, -10), (1.715, -14), (1.72, -.5), (1.85, -3), (2.04, -10), (2.095, -16), (2.10, 0), (4, 0)]), .6)
ALL = dict(finale=finale, jackpot=jackpot, spin=spin, step1=lambda: step(1), step2=lambda: step(2), step3=lambda: step(3), orb=lambda: orb(0), orb_sr=lambda: orb(1), freeze=freeze, broken=broken)
for k, f in ALL.items():
    if ONLY and k not in ONLY: continue
    x = f(); save(f'{OUT}/{k}.mp3', x, 128); print(k, f'{len(x)/SR:.2f}s', flush=True)
