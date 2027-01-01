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
# ---- EDM の部品(150拍)。胸に来るのは 40〜60Hz、スマホで聞こえるのは歪ませた 100〜800Hz。両方を必ず重ねる ----
BT = .40
hz = lambda p: 440*2**((p - 69)/12)
def ekick(p=38, s=.38, hard=1.0):                            # 芯の低音が歪みながら伸びるキック。高さを曲の音に合わせる
    t = T(s); f0 = hz(p - 12 if hz(p) > 62 else p); ph = phase(f0 + 240*np.exp(-t*34) + 900*np.exp(-t*190)); x = np.sin(ph)*env(len(t), .0006, .24, .09); d = drive(st(x), 7.5*hard, 1.0)*.9; d = d*.80 + bp(d, 110, 1400)*.80; return (d + bp(noise(s), 1800, 8000)*env(len(t), .0003, .006)[:, None]*1.1)*np.clip((s - t)/.03, 0, 1)[:, None]
def sub(p, s, punch=0.0):                                    # 床を揺らす低音。2・3倍の音を足して小さなスピーカーにも出す
    t = T(s); f = hz(p)*(1 + punch*np.exp(-t*16)); x = np.sin(phase(f)); x = drive(st(x), 3.6, .9)*1.25 + st(.30*np.sin(2*phase(f)) + .12*np.sin(3*phase(f))); return x*env(len(t), .004, 99)[:, None]*np.clip((s - t)/.04, 0, 1)[:, None]*.8
def reese(p, s, rate=5.0, lo=180, hi=2600):                  # うなる低音(少しずれた鋸波が干渉し、口を開け閉めする)
    n = N(s); t = T(s); x = np.stack([sum(saw(hz(p)*(1 + d*(1 if c else -1)), n, rng.random()) for d in (-.011, 0, .009, .017)) for c in (0, 1)], 1)/4; k = (.5 - .5*np.cos(2*np.pi*rate*t))[:, None]; y = lp(x, lo*2)*(1 - k*.5) + bp(x, lo, hi)*k*1.6 + bp(x, 500 + 300*0, 900)*k*1.2; return drive(y, 4.4, .9)*1.15*np.clip((s - t)/.03, 0, 1)[:, None]*env(n, .004, 99)[:, None]
def chordsaw(ch, s, a=.004, d=9, cut=12000): n = N(s); return sum(supersaw(hz(p), s, 9, .013, (200, cut))*(1.0 if p < 72 else .8) for p in ch)/len(ch)**.5*env(n, a, d)[:, None]*np.clip((s - T(s))/.02, 0, 1)[:, None]
def pump(x, at, depth=.85, rel=.15): return duck(x, at, depth, rel)
def clap(): o = np.zeros((N(.35), 2)); [put(o, bp(noise(.3), 900, 6500)*env(N(.3), .0005, .004 if q < 3 else .07)[:, None], a, 1.6) for q, a in enumerate((0, .009, .019, .028))]; return o
def rise(s, lo=300, hi=9000, p0=50, p1=74):                  # 上り: 風・鋸波・速くなる刻み
    t = T(s); q = t/s; o = (bp(noise(s), 400, 2500)*(1 - q)[:, None] + bp(noise(s), 2000, 12000)*q[:, None])*(q**1.8)[:, None]*.9; return o + supersaw(hz(p0)*2**(q*(p1 - p0)/12), s, 9, .014, (200, hi))*(q**1.4)[:, None]*.9
def dropfx(s=1.6): t = T(s); f = 32 + 130*np.exp(-t*3.2); return drive(st(np.sin(phase(f))), 2.4, .7)*env(len(t), .002, s*.42)[:, None]   # 落ちる低音
# ---- 焼く物 ----
def finale():
    """確定の一幕。0秒=「キュイン」の始まり、光=L。区切りは gacha_fx.js の GFX_F と同じ値(光からの秒数。150拍の倍数)。
    大写し .0 → 引く .56 → 文字が当たる .80 → 止まる 1.60 → 解放 3.60 → 3連打 4.40/4.80/5.20 → 落ちる(ドロップ) 5.60 → 獲得画面 7.20"""
    L = .30; H, STOP, GO, HITS, LAND, E = L + .80, L + 1.60, L + 3.60, [L + x for x in (4.40, 4.80, 5.20)], L + 5.60, L + 7.20
    B = lambda: np.zeros((N(E + 1.6), 2)); o = B(); dry = B()                                # 前半(止まるまで)
    put(o, kyuin(2349.3, .28, 1.2), .0, .60); put(o, hp(suck(.34), 500), -.02, .5); put(dry, ekick(38, .5), L, 1.0); put(dry, dropfx(.7), L, .7); put(o, crash(2.5), L, .5); put(o, rise(.78), H - .78, .55); put(dry, reese(38, .76, 7.5), L + .02, .42)
    put(dry, ekick(38, .42), H, 1.25); put(dry, sub(26 + 12, .8, 1.5), H, .9); put(dry, taiko(), H, .9); put(dry, kit('cinematic-hits/cinematic-slam-big'), H, .5); put(o, kit('cinematic-hits/cinematic-metal-big'), H, .24)
    put(o, brass(D, .7), H, 1.0); put(o, chordsaw([50, 62, 66, 69, 74, 78, 81], .80, .003, .6), H, .80); put(o, midi([(52, [(0, [62, 69, 74, 78], 1.6, 118)])], 120, .3), H, .6); put(o, crash(2.4), H, .9); put(o, coins(60, .7, 9), H + .04, .8); put(o, gliss(74, 98, .55, 118, 9), H + .06, .7); put(dry, ekick(38), H + .40, 1.0)
    a = verb(pump(o, [L, H, H + .4], .6, .12), 1.9, .28)[:len(o)] + verb(dry, .9, .10)[:len(o)]; c = np.ones(len(a)); i = N(STOP); c[i:] = np.exp(-np.arange(len(a) - i)/SR/.004); a = master(wide(a, 1.25), (8, 0, 5), 10)*c[:, None]
    # 止まる: 電源が落ちる → 部屋の鳴りだけ → 空気が吸い込まれる
    o = B(); dry = B(); t = T(.5); f = 1900*np.exp(-t*9) + 40; put(dry, drive(st(np.sin(phase(f) + 2.2*np.sin(phase(f*.503)))*np.exp(-t/.13)), 2.4, .7), STOP, .7); put(dry, hp(noise(.04), 1800)*env(N(.04), .0003, .008)[:, None], STOP, 3.0); put(dry, kit('mechanical/mechanical-switch-heavy'), STOP, 1.1); put(dry, dropfx(1.0), STOP, .9)
    put(o, hp(pad(midi([(14, [(0, [50, 57], 3, 90)])], 120, 1.0), 1.1), 90), STOP + .02, .35); s = verb(o, 2.4, .6)[:len(o)] + verb(dry, 2.2, .18)[:len(o)]; s = ride(master(s, (4, 1, 3), 3)*.62, [(0, 0), (STOP + .35, 0), (STOP + .75, -36), (STOP + .9, -90), (99, -90)])
    o = B(); put(o, suck(.42), GO - .42, 1.0); put(o, hp(noise(.3), 900)*(np.linspace(0, 1, N(.3))**3)[:, None], GO - .3, .7); s += master(o, (0, 0, 2), 2)*.8; c = np.ones(len(s)); i = N(GO); c[i - N(.012):i] = np.linspace(1, 0, N(.012)); c[i:] = 0; s *= c[:, None]
    # 解放: 爆発+うなる低音。2拍で一気に詰めて3連打、着地がドロップ(4つ打ち・ポンプする和音・重低音)
    o = B(); dry = B(); syn = B(); ks = [GO, GO + .4] + HITS + [LAND + .4*i for i in range(4)]; put(dry, kit('cinematic-hits/cinematic-slam-big'), GO, .8); put(dry, dropfx(1.5), GO, 1.0); put(o, crash(3), GO, 1.0); put(o, kyuin(1760, .16, .8), GO - .02, .5); put(dry, hp(noise(.7), 1500)*env(N(.7), .0004, .11)[:, None], GO, .9)
    for q in (GO, GO + .4): put(dry, ekick(38, .36), q, 1.15)
    put(syn, reese(38, .78, 10), GO, .85); put(syn, rise(.78, p0=50, p1=74), GO + .02, .60)
    for q in range(16): put(dry, clap() if q%2 else bp(noise(.05), 2500, 9000)*env(N(.05), .0004, .015)[:, None]*1.5, GO + .05*q, .10 + .030*q)                    # 詰まっていく刻み
    for q in range(16): put(syn, chordsaw([[62, 65, 69, 74][q%4] + 12*(q > 7)], .055, .002, .05), GO + .05*q, .28 + .02*q, (-1)**q*.5)
    for q in range(14): d = float(rng.uniform(.02, .06)); z = bp(noise(d), 1400 + 900*(q%3), 9500)*np.sign(np.sin(2*np.pi*(90 + 30*(q%4))*T(d)))[:, None]; put(dry, z, GO + .1 + .05*q, .26, (-1)**q*.85)          # 柱を走る電気
    for j, (at, ch) in enumerate(zip(HITS, ([62, 65, 69], [64, 67, 72], [66, 69, 74]))):
        v = .80 + .12*j; rt = (38, 36, 42)[j]; put(dry, ekick(rt, .34), at, 1.2*v); put(dry, sub(rt, .30, 1.2), at, .7); put(dry, taiko(), at, v*.55); put(dry, kit('impacts/impact-deep-hard'), at, .5); put(o, brass([c + 12*(j == 2) for c in ch], .16), at, .85*v); put(syn, chordsaw([ch[0] - 12] + ch + [c + 12 for c in ch], .27, .002, .14), at, 1.1*v); put(o, chime(1174.7*2**([0, 2, 4][j]/12), .6, .22, 1.3), at, .30); put(o, crash(1.2), at, .35 + .1*j)
        put(syn, reese(rt, .17, 12), at + .20, .75); put(dry, bp(noise(.16), 500, 6000)*(np.linspace(0, 1, N(.16))**2)[:, None], at - .16, .45)
    put(o, suck(.26), LAND - .27, .8); DD = [62, 66, 69, 74, 78]; put(o, kyuin(2489, .10, 1.5), LAND - .10, .55)
    for q in range(4): put(dry, ekick(38, .37), LAND + .4*q, 1.35); put(dry, clap(), LAND + .4*q, .5*(q%2)); put(dry, hp(noise(.12), 7000)*env(N(.12), .001, .05)[:, None], LAND + .4*q + .2, 1.0); put(syn, sub(38, .19), LAND + .4*q + .20, .95); put(syn, reese(38, .18, 11), LAND + .4*q + .2, .50)
    put(dry, kit('cinematic-hits/cinematic-slam-big'), LAND, .7); put(dry, taiko(), LAND, .8); put(o, kit('cinematic-hits/cinematic-metal-big'), LAND, .3); put(o, crash(3.2), LAND, 1.1); put(o, coins(150, 1.4, 51), LAND, .75); put(o, gliss(62, 98, .5, 120, 46), LAND + .03, .8); put(dry, dropfx(1.2), LAND, .6)
    for q, (b, ch) in enumerate(((0, [50, 62, 66, 69, 74, 78]), (.8, [55, 62, 67, 71, 74, 79]), (1.2, [57, 64, 69, 73, 76, 81]))): put(syn, chordsaw(ch, (.8, .4, .4)[q], .003, 3), LAND + b, 1.25); put(o, brass([c for c in ch if 60 < c < 76], (.55, .22, .25)[q]), LAND + b, .75)
    for b, p, d in ((0, 86, .3), (.3, 90, .1), (.4, 93, .3), (.7, 90, .1), (.8, 91, .2), (1.0, 93, .2), (1.2, 95, .1), (1.3, 97, .1), (1.4, 98, .2)): put(syn, chordsaw([p - 12, p], d + .02, .002, .3), LAND + b, .80); put(o, chime(hz(p), .3, .15), LAND + b, .16)
    put(o, midi([(52, [(0, [62, 69, 74, 78, 81], 3.0, 122)])], 120, .3), LAND, .7); put(dry, midi([('drum:16', [(i/12*.8, 40, .05, 60 + 66*i/12) for i in range(12)])], 60, .2), LAND + .8, .9); put(o, suck(.8), E - .8, .9); put(syn, rise(.8, p0=62, p1=86), E - .8, .40)
    syn = pump(shelf(hp(syn, 34), 5000, 2), ks); o = pump(o, ks, .45, .10); b = verb(o, 1.7, .24)[:len(o)]*1.35 + verb(hp(syn, 220), 1.2, .14)[:len(o)]*1.1 + syn*.62 + verb(dry, .7, .07)[:len(o)]
    b = ride(master(wide(b, 1.25), (7.5, 1, 8.5), 10.5, thr=-15), [(0, 0), (GO - .002, 0), (GO + .12, -1), (GO + .3, -3.5), (HITS[0] - .12, -1.5), (HITS[0] - .03, -14), (HITS[0] - .004, -14), (HITS[0], -1.2), (HITS[1] - .04, -3), (HITS[1] - .02, -12), (HITS[1] - .004, -12), (HITS[1], -.8), (HITS[2] - .04, -3), (HITS[2] - .02, -12), (HITS[2] - .004, -12), (HITS[2], -.4), (LAND - .10, -3), (LAND - .07, -24), (LAND - .004, -24), (LAND, 0), (E + 2, 0)])
    c = np.ones(len(b)); i = N(E); c[i:] = np.exp(-np.arange(len(b) - i)/SR/.12); return fade(limit(a + s + b*c[:, None], -1.5), .3)
def jackpot():
    """獲得画面の曲。150拍・8小節のEDM(自作の旋律)。2周演奏し、2周目を繰り返す(継ぎ目に残響が入っているので切れ目が出ない)"""
    B = BT; bars = 8; R = 2; one = bars*4*B; Ls = R*one + 1.2
    CH = [(43, [67, 71, 74]), (45, [69, 73, 76]), (42, [66, 69, 73]), (47, [66, 71, 74]), (40, [67, 71, 76]), (45, [69, 73, 76]), (38, [66, 69, 74]), (45, [67, 73, 76])]
    MEL = [[(74, .5), (79, .5), (83, .75), (81, .75), (83, .5), (86, 1)], [(85, .75), (83, .75), (81, .5), (76, 1), (81, .5), (85, .5)], [(81, .75), (78, .75), (85, 1), (83, .5), (81, 1)], [(83, 1.5), (78, .5), (83, .5), (85, .5), (86, 1)],
           [(88, .75), (86, .75), (83, .5), (79, 1), (83, .5), (86, .5)], [(85, .75), (86, .75), (88, 1.5), (85, .5), (81, .5)], [(90, 1.5), (88, .5), (86, 1), (81, 1)], [(83, .5), (85, .5), (86, .5), (88, .5), (90, .5), (91, .5), (93, 1)]]
    Z = lambda: np.zeros((N(one + 1.2), 2)); low, syn, lead, dry, top = Z(), Z(), Z(), Z(), Z(); ks = [i*B for i in range(bars*4)]; cl = clap(); kk = {r: ekick(r, .37) for r in {c[0] for c in CH}}; hat = hp(noise(.12), 7000)*env(N(.12), .001, .05)[:, None]; tick = hp(noise(.03), 8000)*env(N(.03), .0005, .010)[:, None]; L_, H_, lo = [], [], []
    for b in range(bars):
        rt, ch = CH[b]; t0 = b*4*B
        for q in range(4):
            x = t0 + q*B; put(dry, kk[rt], x, 1.35); put(top, hat, x + B/2, 1.0)
            if q%2: put(dry, cl, x, .62)
            for e in range(4): put(top, tick, x + e*B/4, .5 if e%2 else .8, (-1)**e*.4)
            put(low, sub(rt, B*.47), x + B*.5, 1.05); put(low, reese(rt, B*.22, 9), x + B*.25, .36); put(low, reese(rt, B*.46, 5), x + B*.5, .52)         # ドン・ブン: 拍の裏を低音が押し返す
        for q, d in ((0, .75), (.75, .75), (1.5, .5), (2, .75), (2.75, .5), (3.25, .75)): put(syn, chordsaw([ch[0] - 12] + ch + [ch[0] + 12], d*B*.92, .003, .5), t0 + q*B, 1.0)
        for e in range(16): p = (ch + [ch[0] + 12, ch[1] + 12, ch[2] + 12])[[0, 2, 1, 3, 2, 4, 3, 5][e%8]] + 12; n = N(.11); put(top, chordsaw([p], .11, .002, .045), t0 + e*B/4, .30, .6*(-1)**e)
        x = t0
        for p, d in MEL[b]: s = d*B; put(lead, chordsaw([p - 12, p], s*.96 + .02, .004, 2.2), x, 1.0); h = max((z + 12*k for z in ch for k in (0, 1) if z + 12*k < p - 2), default=p - 5); put(lead, chordsaw([h], s*.94, .004, 2.2), x, .45); L_.append((x/B, p, d*.92, 122)); H_.append((x/B, h, d*.92, 104)); lo.append((x/B, p - 12, d*.92, 112)); x += s
        if b in (0, 4): put(top, crash(2.6), t0, .85); put(dry, dropfx(1.2), t0, .5)
        if b in (3, 7): put(syn, rise(B*2, p0=62, p1=86), t0 + 2*B, .45); [put(dry, cl, t0 + 3*B + e*B/4, .30 + .1*e) for e in range(4)]
    P = lambda tr: pad(midi(tr, 60/B, 1.0), one + 1.2); br = P([(61, L_ + lo), (56, L_)]); gl = P([(9, [(a, p + 12 if p < 84 else p, d, v) for a, p, d, v in L_]), (14, [(a, p, d, 84) for a, p, d, v in L_])]); ht = P([(55, [(b*4, CH[b][1], .5, 120) for b in range(0, bars, 2)]), (52, [(b*4, [c for c in CH[b][1]] + [CH[b][1][0] + 12], 3.9, 92) for b in range(bars)])])
    mus = pump(shelf(hp(syn*.95 + lead*.85 + br*.62 + ht*.55, 150), 4500, 2.5), ks, .80, .13); top = pump(shelf(top*.8 + gl*.7, 5000, 3), ks, .35, .08); low = pump(hp(low, 34), ks, .92, .10)
    o = verb(mus, 1.3, .17) ; a = Z(); n = len(a); o = o[:n]*2.9 + verb(top, 1.0, .16)[:n]*3.6 + low*.9 + verb(dry, .5, .05)[:n]*1.12; f = np.zeros((N(Ls), 2)); [put(f, o, r*one) for r in range(R)]
    f = master(wide(f, 1.35), (8.5, .5, 7), 10, -1.5, -16); return fade(f[:N(one*2 + .5)], .05)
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
    # EDMの上り: 低音の脈がだんだん詰まり、和音が吸い込まれていく
    x = 0.; pl = []
    while x < 2.36: pl.append(x); x += .40*(1 - x/2.4)**.9*.9 + .05
    for i, a in enumerate(pl): put(dry, ekick(38, min(.3, .06 + (2.4 - a)*.14)), a, .30 + .55*a/2.4); put(dry, clap(), a, .05 + .30*(a/2.4)**2)
    put(o, pump(reese(38, 2.38, 3.5)*(.15 + .85*p[:N(2.38)]**1.5)[:, None], pl, .8, .06), 0, .55); put(o, pump(sum(chordsaw([c], 2.38, .2, 99) for c in (50, 57, 62, 66))*(p[:N(2.38)]**2)[:, None], pl, .8, .05), 0, .42)
    put(dry, ekick(38, .5), 2.4, 1.1); put(dry, dropfx(1.2), 2.4, .8); put(dry, boom(170, 46, 1.3, .32), 2.4, .5); put(dry, taiko(), 2.4, .9); put(o, crash(2.4), 2.4, .75); put(o, coins(30, .8, 2), 2.42, .5)
    m = verb(o, 1.5, .24)[:len(o)] + verb(dry, .8, .14)[:len(o)]; return fade(ride(master(wide(m, 1.2), (7.5, .5, 6.5), 9), [(0, 0), (.3, -3), (.6, -8), (1.3, -6), (2.0, -4), (2.34, -2), (2.37, -12), (2.395, -12), (2.4, 0), (4, 0)]), .5)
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
DUB = .36                                                    # gacha_fx.js の GFX_DUB と同じ値
def heart(i, T0, L_, glass=False):
    """鼓動1回(ドッ……クン)。i=0..2 で強くなる。遅く重く: 33〜45Hz まで沈む低音が長く残り、胸の壁を内側から押す。glass=割れたガラスが一緒に震える"""
    v = (.84, .92, 1.0)[i]; dry = np.zeros((N(L_), 2))
    for d, g2, f0 in ((0, 1.0, 36.), (DUB, .80, 32.)):
        tt = T(1.15); fq = f0 + 46*np.exp(-tt*17); e = np.minimum(1, tt/.012)*np.where(tt < .09, 1, np.exp(-(tt - .09)/(.13 if d == 0 else .26))); ph = phase(fq); b = np.sin(ph) + .45*np.sin(2*ph + .4) + .22*np.sin(3*ph)
        put(dry, drive(st(b*e), 3.4 + 1.2*i, .85), T0 + d, g2*1.6); m = T(.45); k = np.sin(phase(74 + 60*np.exp(-m*26)))*np.minimum(1, m/.006)*np.exp(-m/.085); put(dry, drive(st(k), 4.5, .9), T0 + d, g2*(1.05 + .1*i))          # 肉を打つ鈍い音(スマホでも聞こえる帯)
        put(dry, lp(taiko(112)[:N(.7)], 260)*env(N(.7), .004, .16)[:, None], T0 + d, g2*.9); put(dry, bp(noise(.60), 90, 420 + 200*i)*(np.sin(np.pi*np.linspace(0, 1, N(.60))**.5)**2)[:, None], T0 + d + .03, g2*(.34 + .12*i))          # 血が押し流される音
        if glass:
            for q in range(7): put(dry, chime(2600*(2.4**rng.random()), .16, .022, 1.4), T0 + d + .02 + .12*rng.random(), .05*(i + 1)*g2, rng.uniform(-.8, .8))
    return ride(master(verb(dry, 1.9, .14)[:len(dry)], (8, 7, 6), 13, thr=-12), [(0, 0), (T0 + .10, 0), (T0 + DUB - .05, -13), (T0 + DUB - .004, -13), (T0 + DUB, -1.5), (T0 + DUB + .15, -2), (T0 + DUB + .9, -12), (99, -12)])*v          # ドッとクンの間をいったん沈めて、2つの山に分ける
def gate(x, a, b, tail): return x*np.interp(np.arange(len(x))/SR, [a - .01, a, b - tail, b - .005], [0, 1, 1, 0])[:, None]
def freeze():
    """0=画面が消える(止まっている間は鳴らさない) / 1.90・3.80・5.50=鼓動(間は完全な無音) / 光は 6.70"""
    L_ = 7.0; o = np.zeros((N(L_), 2)); dry = o.copy(); t = T(.34); f = 3400*np.exp(-t*13) + 48; x = np.sin(phase(f) + 2.4*np.sin(phase(f*.503)))*np.exp(-t/.10); put(dry, drive(st(x), 2.5, .7), 0, .8); put(dry, hp(noise(.05), 1800)*env(N(.05), .0003, .009)[:, None], 0, 3.4); put(dry, kit('mechanical/mechanical-switch-heavy'), 0, 1.0); put(dry, dropfx(.5), .01, 1.0)
    out = ride(master(verb(dry, 1.0, .10)[:len(o)], (6, 1, 4), 7), [(0, 0), (.25, -4), (.50, -40), (.56, -90), (9, -90)])
    for i, (q, nx) in enumerate(((1.90, 3.80), (3.80, 5.50), (5.50, 6.66))): out += gate(heart(i, q, L_), q, nx, (.55, .45, .25)[i])
    return fade(limit(out, -1.5), .2)
def glassbreak(size, seed):
    """本物の板ガラスが割れる音。反響を付けない(手元の端末から鳴ったと感じさせる)。
    割れの先端が走る細かい破裂の連なり+ガラスの板の鳴り(高い不揃いの倍音がすぐ消える)+筐体を打つ鈍い音+遅れて落ちる粒"""
    r = np.random.default_rng(seed); s = 1.4; o = np.zeros((N(s), 2)); k = N(s)
    c = np.zeros((k, 2)); m = int(150*size)
    for i in range(m): a = .0006 + .085*size*r.random()**2.6; w = N(.0016 + .004*r.random()); p = bp(r.standard_normal((w + 200, 2)), 1500 + 3500*r.random(), 15000)[200:]*np.exp(-np.arange(w)/(w*.25))[:, None]; put(c, p, a, (1 - a*6)*(.25 + .9*r.random()**2), r.uniform(-.6, .6))
    for i in range(int(46*size)): f = 1900*(6.2**r.random()); t = T(.30); put(o, (np.sin(2*np.pi*f*t + r.random()*6)*np.exp(-t/(.008 + .050*r.random()**2)))[:, None]*np.ones(2), .05*size*r.random()**2, .16*r.random(), r.uniform(-.7, .7))
    put(o, c, 0, 1.25); t = T(.25); put(o, st(np.sin(phase(150 + 260*np.exp(-t*70)))*np.exp(-t/.030)), 0, 1.3*size); put(o, bp(noise(.06), 300, 1800)*env(N(.06), .0003, .010)[:, None], 0, 1.8); put(o, kit('foley/foley-glass-touch'), 0, .5)
    for i in range(int(16*size)): a = .10 + .8*r.random()**1.6; put(o, chime(2600*(3.0**r.random()), .10, .012, 1.5), a, .10*(1 - a)*r.random(), r.uniform(-.8, .8))          # こぼれる粒
    return o
def tick(seed): r = np.random.default_rng(seed); o = np.zeros((N(.25), 2)); [put(o, bp(r.standard_normal((N(.004), 2)), 2500, 14000)*np.exp(-np.arange(N(.004))/60)[:, None], a, g) for a, g in ((0, 1), (.011, .5), (.034, .7), (.041, .3))]; return put(o, chime(5200, .1, .010, 1), 0, .15)
def broken():
    """0=突然割れる(.50 に始まる) / 1.20=小さく伸びる / 2.00=2発目、液晶が壊れる / 3.00=画面が死ぬ / 4.50・6.40・8.10=鼓動 / 9.30=砕け散る。間は無音"""
    L_ = 11.3; out = np.zeros((N(L_), 2)); r = np.random.default_rng(11)
    a = glassbreak(1.0, 3); put(a, ekick(38, .22), 0, .9); a = master(a, (3, 1, 5), 15); put(out, ride(pad(a, 1.15), [(0, 0), (.5, -3), (1.0, -40), (1.15, -90)]), 0, 1)
    put(out, tick(5), 1.20, .55); put(out, tick(8), 1.46, .30); put(out, tick(9), 1.83, .45)
    b = glassbreak(1.35, 8); put(b, ekick(36, .3), 0, 1.1); b = master(b, (5, 1, 5), 15); put(out, ride(b, [(0, 0), (.3, -4), (1.0, -14), (1.39, -40)]), 2.00, 1)
    e = np.zeros((N(1.05), 2)); t = .05                       # 液晶と音が壊れる: 詰まった音が細かくくり返し、低いうなりへ落ちる
    src = pad(spin(), 3.9)[N(1.2):N(2.38)]
    while t < .93:
        d = r.choice([.020, .033, .047, .07]); k = int(r.integers(2, 6)); i = r.integers(0, len(src) - N(d)); z = np.round(src[i:i + N(d)]*7)/7; z[:40] *= np.linspace(0, 1, 40)[:, None]; z[-40:] *= np.linspace(1, 0, 40)[:, None]
        for j in range(k):
            if t < .95: put(e, z, t, .40 + .35*t, r.uniform(-.7, .7)); t += d
        t += r.choice([0, .02, .05])
    put(e, drive(st(np.sign(np.sin(2*np.pi*60*T(.95)))*.3), 2, .5)*np.linspace(.2, 1, N(.95))[:, None], .04, .5); put(e, reese(38, .95, 9), 0, .5*1); e = master(e, (5, 1, 2), 6)*.7; e[N(.985):] = 0; put(out, e, 2.02, 1)
    z = drive(st(np.sin(phase(2600*np.exp(-T(.22)*16) + 45))*np.exp(-T(.22)/.06)), 2.5, .7); put(z, hp(noise(.03), 1800)*env(N(.03), .0003, .006)[:, None], 0, 2.5); put(out, z, 3.00, .7); put(out, kit('mechanical/mechanical-switch-heavy'), 3.0, .5)          # プツッ
    for i, (q, nx) in enumerate(((4.50, 6.40), (6.40, 8.10), (8.10, 9.28))): out += gate(heart(i, q, L_, True), q, nx, (.55, .45, .25)[i])
    o = np.zeros((N(1.95), 2)); dry = o.copy(); put(dry, glassbreak(2.0, 21), 0, 1.6); put(dry, ekick(38, .5), 0, 1.3); put(dry, dropfx(1.5), 0, 1.2); put(dry, kit('cinematic-hits/cinematic-slam-big'), 0, .8); put(dry, hp(noise(.9), 2200)*env(N(.9), .0004, .10)[:, None], 0, 1.1)
    for i in range(170): q = r.random()**1.7; put(o, chime(1900*(4.2**r.random())*(1 + q), .4, .02 + .11*r.random()*(1 - q*.5), 1.6), q*1.2, .07 + .22*(1 - q)*r.random(), r.uniform(-1, 1))
    put(o, crash(1.9), 0, .5); m = verb(o, 1.3, .2)[:len(o)] + verb(dry, .8, .08)[:len(o)]; put(out, fade(master(wide(m, 1.25), (6, .5, 4), 9), .5), 9.30, 1); return fade(limit(out, -1.5), .1)
ALL = dict(finale=finale, jackpot=jackpot, spin=spin, step1=lambda: step(1), step2=lambda: step(2), step3=lambda: step(3), orb=lambda: orb(0), orb_sr=lambda: orb(1), freeze=freeze, broken=broken)
if __name__ == '__main__':
    for k, f in ALL.items():
        if ONLY and k not in ONLY: continue
        x = f(); save(f'{OUT}/{k}.mp3', x, 128); print(k, f'{len(x)/SR:.2f}s', flush=True)
