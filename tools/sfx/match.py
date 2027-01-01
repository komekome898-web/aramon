"""試合の気持ちよさの音を焼く: python3 tools/sfx/match.py <sfx-kit の sounds フォルダ> [名前,…] [--out フォルダ]
   焼いた物は audio/match/*.mp3。鳴らすのは match_fx.js。音の高さは D(レ)の長調でそろえる。"""
import sys
if '--out' not in sys.argv: sys.argv += ['--out', 'audio/match']
from gacha import *
Z = lambda s: np.zeros((N(s), 2))
def thud():                                                  # 命中の芯。何十回も鳴るので短く、低音は一瞬だけ
    o = Z(.22); put(o, ekick(38, .13, .8), 0, 1.0); put(o, bp(noise(.05), 1800, 9000)*env(N(.05), .0004, .009)[:, None], 0, 1.5); return fade(master(o, (3, 0, 3), 5), .05)
def note():                                                  # 命中の音程。再生の速さで1段ずつ上げる
    o = Z(.6); put(o, midi([(12, [(0, 74, .4, 122)]), (9, [(0, 86, .4, 96)]), (46, [(0, 74, .4, 100)])], 120, .4), 0, 1.2); put(o, chordsaw([74, 81], .16, .002, .05), 0, .30); return fade(master(verb(o, .7, .14)[:len(o)], (-4, 0, 3), 3), .2)
def milestone():                                             # 5回ごと: 駆け上がる鈴と和音
    o = Z(1.3); put(o, gliss(74, 98, .22, 112, 9), 0, .9); put(o, chordsaw([62, 69, 74, 78, 81], .5, .003, .16), .20, .55); put(o, chime(2349, 1.0, .5), .20, .5); put(o, ekick(38, .25), .20, 1.0); return fade(master(verb(o, 1.0, .2)[:len(o)], (3, 0, 4), 6), .4)
CH = [[62, 69, 74, 78], [67, 71, 74, 79], [69, 73, 76, 81], [71, 74, 78, 83], [62, 69, 74, 78, 81, 86]]
RT = [38, 43, 45, 47, 38]
def kill(i):
    """撃破。重い一打(0秒)→ すぐ和音。数が増えるほど高く・長く・厚く"""
    L_ = (1.5, 1.8, 2.1, 2.5, 4.2)[i]; ch = CH[i]; dry, mus = Z(L_), Z(L_)
    put(dry, ekick(RT[i], .42), 0, 1.5); put(dry, dropfx(.9 + .2*i), 0, .75 + .1*i); put(dry, kit('cinematic-hits/cinematic-slam-big'), 0, .5 + .08*i); put(dry, bp(noise(.12), 2500, 12000)*env(N(.12), .0005, .03)[:, None], 0, 1.5)
    put(mus, chordsaw([c for c in ch], .42 + .12*i, .003, .20 + .05*i), .09, .8); put(mus, brass(ch, .45 + .1*i), .09, .55 + .06*i); put(mus, chime(hz(ch[-1] + 12), .9 + .3*i, .5), .09, .55)
    if i: put(mus, gliss(74, 86 + 3*i, .09*i + .12, 112, 9), .16, .55); put(mus, crash(1.4 + .3*i), 0, .28 + .05*i)
    if i >= 2: [put(dry, ekick(RT[i], .2), .2*k + .2, .8) for k in range(i)]; put(mus, chordsaw([c + 12 for c in ch[1:]], .3, .003, .12), .4, .5)
    if i == 4:                                               # 無双: 4拍の短いEDM
        for k, (c, r) in enumerate((([67, 71, 74, 79], 43), ([69, 73, 76, 81], 45), ([71, 74, 78, 83], 47), ([74, 78, 81, 86], 38))):
            x = .8 + .4*k; put(dry, ekick(r, .34), x, 1.3); put(dry, sub(r, .18), x + .2, .9); put(mus, chordsaw(c, .36 if k < 3 else 1.3, .003, .2 if k < 3 else .6), x, .85); put(mus, brass(c, .36 if k < 3 else 1.2), x, .5)
        put(mus, gliss(74, 98, .4, 116, 9), 1.95, .6); put(mus, crash(2.0), 2.0, .5); put(mus, coins(60, 1.6, 4), 2.1, .5)
    return fade(master(wide(verb(mus, 1.2, .18)[:len(mus)], 1.25)*(1.9 + .15*i) + verb(dry, .6, .06)[:len(dry)]*1.1, (5, 2, 6), 8 + .4*i), .5)
def roll(): o = Z(.09); put(o, chime(1760, .08, .02, 1.2), 0, 1); put(o, bp(noise(.01), 2500, 12000)*env(N(.01), .0003, .003)[:, None], 0, 1); return fade(norm(o, -6), .02)
def stamp():                                                 # 数字が止まる一打
    o = Z(1.0); put(o, ekick(38, .32), 0, 1.3); put(o, kit('cinematic-hits/cinematic-slam-big'), 0, .35); put(o, chordsaw([62, 69, 74, 78], .3, .003, .1), .01, .5); put(o, chime(2349, .7, .3), .01, .5); return fade(master(verb(o, .9, .14)[:len(o)], (4, 0, 3), 6), .3)
def best():
    """自己最高: 吸い込み(0〜.6)→ 無音 → .80 に大きな一打 → 8拍のEDMと硬貨の雨"""
    L_ = 5.6; dry, mus = Z(L_), Z(L_); put(mus, suck(.6), 0, .9); put(mus, rise(.6, p0=62, p1=86), 0, .5); h = .80; B = .40
    put(dry, kit('cinematic-hits/cinematic-slam-big'), h, .9); put(dry, dropfx(1.4), h, 1.1); put(mus, crash(3.0), h, .6)
    P = [([67, 71, 74, 79], 43, 86), ([69, 73, 76, 81], 45, 88), ([71, 74, 78, 83], 47, 90), ([69, 73, 76, 81], 45, 88), ([67, 71, 74, 79], 43, 91), ([69, 73, 76, 81], 45, 93), ([74, 78, 81, 86], 38, 98)]
    cl = clap()
    for k, (c, r, m) in enumerate(P):
        x = h + k*B; e = k == 6; put(dry, ekick(r, .36), x, 1.4); put(dry, sub(r, .18), x + B/2, 1.0); put(dry, reese(r, .18, 6), x + B/2, .35)
        if k%2: put(dry, cl, x, .5)
        put(mus, chordsaw(c, 1.8 if e else .36, .003, .9 if e else .22), x, .8); put(mus, brass(c, 1.6 if e else .34), x, .5); put(mus, chordsaw([m - 12, m], 1.6 if e else .19, .003, .9 if e else .3), x, .6)
        if not e: put(mus, chordsaw([m - 9, m + 3 - 12], .17, .003, .2), x + B/2, .35)
    put(mus, gliss(74, 98, .4, 118, 9), h + 5*B, .7); put(mus, coins(150, 2.6, 7), h + 1.6, .55); put(mus, crash(2.4), h + 6*B, .6)
    o = wide(verb(mus, 1.3, .18)[:len(mus)], 1.3) + verb(dry, .5, .05)[:len(dry)]*1.15; o = master(o, (7, .5, 5), 9); g = np.ones(len(o)); g[N(.62):N(.795)] = 0; return fade(o*g[:, None], .7)
ALL = dict(thud=thud, note=note, milestone=milestone, **{f'kill{i + 1}': (lambda i=i: kill(i)) for i in range(5)}, roll=roll, stamp=stamp, best=best)
if __name__ == '__main__':
    for k, f in ALL.items():
        if ONLY and k not in ONLY: continue
        x = f(); save(f'{OUT}/{k}.mp3', x, 128); r = lambda y: 20*np.log10(np.sqrt((y**2).mean()) + 1e-9); print(k, f'{len(x)/SR:.2f}s 全体{r(x):.1f} 低{r(lp(x, 120)):.1f} 中{r(bp(x, 300, 3000)):.1f} 高{r(hp(x, 4000)):.1f} 山{np.abs(x).max():.2f}', flush=True)
