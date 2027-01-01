"""ガチャの確定の一幕で使う、筆文字の金細工を焼く: python3 tools/brush_title.py <yuji-boku の files フォルダ> [名前…] [--out フォルダ]
   字=Yuji Boku(SIL OFL 1.1。npm の @fontsource/yuji-boku)を太らせた物。SSR は下の筆の線から自分で描く。
   作り方: 字の形 → 縁からの距離で盛り上げる → 筆の毛の溝を字の流れに沿って彫る → 金の映り込みを計算 → 漆の台と金の縁と厚みを付ける。"""
import sys, glob, io, os, numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gb, map_coordinates as mc, shift as sh, zoom
args = sys.argv[1:]; OUT = 'images/gacha'
if '--out' in args: i = args.index('--out'); OUT = args[i + 1]; del args[i:i + 2]
SRC, ONLY = args[0], args[1:]; rng = np.random.default_rng(5); _f = {}
def font_for(ch, px):
    if ch not in _f:
        for p in sorted(glob.glob(SRC + '/*japanese-400-normal*.woff2')):
            f = TTFont(p)
            if ord(ch) in f.getBestCmap(): f.flavor = None; b = io.BytesIO(); f.save(b); _f[ch] = b; break
    _f[ch].seek(0); return ImageFont.truetype(_f[ch], px)
def glyph(ch, px, fat):                                             # 1字。fat=太らせる量(px)。角は筆の丸みになる
    F = font_for(ch, px); b = F.getbbox(ch); p = fat + 12; im = Image.new('L', (b[2] - b[0] + p*2, b[3] - b[1] + p*2)); ImageDraw.Draw(im).text((p - b[0], p - b[1]), ch, font=F, fill=255); m = np.asarray(im) > 127; return edt(~m) < fat
def brush(strokes, size):                                           # 筆の線: 点列(x,y,太さ)をなめらかにつなぎ、毛の束で塗る。終わりはかすれる
    h, w = size; m = np.zeros((h, w), bool); yy, xx = np.mgrid[0:h, 0:w]
    from scipy.interpolate import PchipInterpolator, CubicSpline
    for st, dry in strokes:
        a = np.array(st, float); t = np.linspace(0, 1, len(a)); u = np.linspace(0, 1, 420); c = CubicSpline(t, a[:, :2])(u); r = PchipInterpolator(t, a[:, 2])(u); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); g = np.gradient(c, axis=0); nrm = np.stack([-g[:, 1], g[:, 0]], 1)/np.maximum(1e-6, np.hypot(*g.T))[:, None]
        nb = 46
        for b in range(nb):
            o = (b/(nb - 1)*2 - 1); end = 1 - dry*rng.random()**1.6*(.35 + .65*abs(o)); k = int(420*end); jit = gb(rng.standard_normal(420), 30)*3; pts = c + nrm*((o*r)[:, None] + jit[:, None]); d.line([tuple(p) for p in pts[:max(2, k)]], fill=255, width=int(max(3, r.max()*2/nb*1.9)))
        for q in range(0, int(420*(1 - dry*.75)), 3): d.ellipse([c[q, 0] - r[q]*.96, c[q, 1] - r[q]*.96, c[q, 0] + r[q]*.96, c[q, 1] + r[q]*.96], fill=255)
        m |= np.asarray(im) > 127
    return m
S_ = lambda: brush([([(330, 105, 30), (270, 62, 44), (165, 78, 50), (105, 160, 50), (165, 240, 56), (270, 300, 62), (315, 395, 58), (235, 490, 54), (115, 500, 40), (40, 440, 16)], .22)], (600, 420))
R_ = lambda: brush([([(120, 60, 50), (122, 190, 46), (112, 340, 50), (96, 530, 30)], .25), ([(60, 92, 26), (200, 52, 44), (330, 92, 50), (350, 190, 48), (270, 275, 44), (130, 300, 30)], .1), ([(190, 290, 30), (270, 380, 52), (350, 470, 58), (455, 540, 20)], .3)], (600, 500))
def compose(items, size, drops=0, seed=3):
    h, w = size; M = np.zeros((h, w), bool)
    for m, x, y, rot in items:
        im = Image.fromarray((m*255).astype('u1')).rotate(rot, expand=True, resample=Image.BICUBIC); a = np.asarray(im) > 127; x, y = int(x), int(y); H = min(a.shape[0], h - y); W = min(a.shape[1], w - x); M[y:y + H, x:x + W] |= a[:H, :W]
    r = np.random.default_rng(seed); ys, xs = np.where(M); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)          # 墨の飛沫
    for _ in range(drops): i = r.integers(len(xs)); a = r.uniform(-.9, .4); L = 40 + 190*r.random()**2; x = xs[i] + np.cos(a)*L*r.choice([-1, 1]); y = ys[i] + np.sin(a)*L; q = 3 + 15*r.random()**2.5; d.ellipse([x - q*1.5, y - q, x + q*1.5, y + q], fill=255)
    return M | (np.asarray(im) > 127)
def lic(M, D, n=26):                                                # 字の流れに沿った毛の溝
    s = gb(D, 5); gy, gx = np.gradient(s); tx, ty = -gy, gx; a2 = np.arctan2(ty, tx)*2; w = np.hypot(tx, ty) + 1e-3; c, s2 = gb(np.cos(a2)*w, 9), gb(np.sin(a2)*w, 9); a = np.arctan2(s2, c)/2; dx, dy = np.cos(a), np.sin(a); z = gb(np.random.default_rng(1).standard_normal(M.shape), 1.1); yy, xx = np.mgrid[0:M.shape[0], 0:M.shape[1]].astype(float); o = np.zeros(M.shape)
    for k in range(-n, n + 1, 2): o += mc(z, [yy + dy*k, xx + dx*k], order=1, mode='reflect')
    return o/o[M].std()
def env(nx, ny, nz):                                                # 映り込む景色: 上=白い空、水平線に暗い帯、下=照り返し、左右に細い灯り
    rx, ry = 2*nz*nx, 2*nz*ny; v = -ry; e = np.where(v > 0, .42 + .75*np.clip(v, 0, 1)**.7, .30 + .42*np.clip(-v, 0, 1)**1.2); e *= 1 - .78*np.exp(-((v + .10)/.13)**2); e += .95*np.exp(-((v - .52)/.10)**2)*(.6 + .4*np.sin(rx*5)) + .55*np.exp(-((rx + .62)/.09)**2) + .45*np.exp(-((rx - .70)/.07)**2) + .30*np.exp(-((v + .62)/.10)**2); return e
RAMP = { 'gold':[(0, (26, 8, 0)), (.18, (104, 44, 2)), (.40, (206, 120, 12)), (.62, (255, 190, 40)), (.85, (255, 228, 120)), (1.15, (255, 250, 215)), (1.5, (255, 255, 250))] }
def ramp(e, k='gold'): x = [p for p, _ in RAMP[k]]; return np.stack([np.interp(e, x, [c[i] for _, c in RAMP[k]]) for i in range(3)], -1)/255
def relief(H, soft=1.2): gy, gx = np.gradient(gb(H, soft)); n = np.sqrt(gx*gx + gy*gy + 1); return -gx/n, -gy/n, 1/n
def over(dst, rgb, a): a = a[..., None]; A = dst[..., 3:]; o = a + A*(1 - a); dst[..., :3] = np.where(o > 1e-4, (rgb*a + dst[..., :3]*A*(1 - a))/np.maximum(o, 1e-4), 0); dst[..., 3:] = o
def smooth(D, e0, e1): return np.clip((D - e0)/(e1 - e0), 0, 1)
def metal(M, lacquer=((120, 4, 6), (22, 0, 6)), depth=54, plate=40, rim=13, bevel=26, rain=False, scale=.5):
    h, w = M.shape; Din = edt(M); Do = edt(~M); P = Do < plate; Dp = edt(P); out = np.zeros((h, w, 4)); yy, xx = np.mgrid[0:h, 0:w].astype(float); hue = lambda off: np.stack([np.clip(np.abs(((xx/w*2.2 + yy/h*.55 + off + s)%1)*6 - 3) - 1, 0, 1) for s in (0, 2/3, 1/3)], -1)
    for k in range(depth, 0, -1):                                   # 厚み(下へ)。奥ほど暗く、途中に明るい筋
        a = sh(P.astype('f4'), (k, k*.16), order=0); q = 1 - k/depth; b = .10 + .55*q**2 + (.35 if k in (depth - 5, depth - 6) else 0) + .22*(k%9 < 2); over(out, np.broadcast_to(ramp(np.array(b*.8)), (h, w, 3)), a)
    t = smooth(yy, 0, h)[..., None]; base = (np.array(lacquer[0])*(1 - t) + np.array(lacquer[1])*t)/255; R = 30; cy = np.floor(yy/(R*.5)); cx = xx + (cy%2)*R; loc = np.hypot((cx%(2*R)) - R, (yy%(R*.5)) - R*.5 - 0); wave = np.zeros((h, w))          # 漆の台に青海波の蒔絵
    for j in range(4): dd = np.hypot(((xx + ((cy + j)%2)*R)%(2*R)) - R, yy - (cy + j + 1)*(R*.5)); wave = np.where(dd < R, np.maximum(wave*(dd >= R), (np.abs((dd%8) - 4) < 1.0)*1.0), wave)
    nx, ny, nz = relief(np.minimum(Dp, 30)*.5, 3); gloss = np.clip(1.5*np.exp(-((-ny - .30)/.10)**2), 0, 1)[..., None]; lac = base*(.8 + .5*np.clip(-ny, 0, 1))[..., None] + wave[..., None]*np.array([.62, .40, .10])*.42 + gloss*.22
    over(out, np.clip(lac, 0, 1), smooth(Dp, 0, 1.5))
    r = np.clip(1 - np.abs(Dp - rim/2 - 1)/(rim/2), 0, 1); H = rim*.7*np.sqrt(np.clip(1 - (1 - r)**2, 0, 1)); e = env(*relief(H, .8)); over(out, ramp(e*1.0), smooth(r, 0, .12))          # 外の金の縁
    r2 = np.clip(1 - np.abs(Dp - rim - 7)/2.6, 0, 1); over(out, ramp(env(*relief(3*r2, .6))*.9), smooth(r2, 0, .4))
    sd = gb(M.astype('f4'), 9); sd = sh(sd, (9, 3), order=1); over(out, np.zeros((h, w, 3)), np.clip(sd*1.5, 0, .8)*(Dp > 1))          # 字が台へ落とす影
    dpt = 20
    for k in range(dpt, 0, -1): over(out, np.broadcast_to(ramp(np.array(.12 + .30*(1 - k/dpt) + .15*(k%5 < 1))), (h, w, 3)), sh(M.astype('f4'), (k, k*.16), order=0))
    x = np.clip(Din/bevel, 0, 1); hair = lic(M, Din, 54); H = bevel*.80*np.sqrt(1 - (1 - x)**2) + 42*gb(M.astype('f4'), 24)*np.clip(Din/6, 0, 1) + .26*hair*np.clip(Din/12, 0, 1); n = relief(H, 1.3); e = env(n[0], n[1] - .15*np.clip(Din/16, 0, 1), n[2])*(1 - .36*np.clip(Din/18, 0, 1)*np.clip(1 - 2.2*np.hypot(n[0], n[1] - .1), 0, 1))*(.97 + .06*hair) + .10*np.clip(Din/30, 0, 1); e = e*(1 - .35*np.exp(-Din/2.2)) + .55*np.exp(-((Din - 3.2)/1.5)**2)*np.clip(-n[1]*1.6 + .25, 0, 1); e = e*(1.10 - .28*yy/h)
    col = ramp(e)
    if rain: L = col@np.array([.3, .59, .11]); c = hue(0); c = c*.92 + .08; col = np.clip(c*np.clip(L*1.55, 0, 1)[..., None] + np.clip(L - .72, 0, 1)[..., None]*2.2, 0, 1)
    over(out, np.clip(col, 0, 1), smooth(Din, 0, 1.6)); s = out[..., 3]
    glow = np.clip(gb(s, 22)*1.35, 0, 1)*.80; g = np.zeros_like(out); g[..., :3] = (hue(0)*.5 + .5) if rain else np.array([1, .60, .10]); g[..., 3] = glow*(1 - 0); over(g, out[..., :3], s); im = Image.fromarray((np.clip(g, 0, 1)*255).astype('u1'), 'RGBA'); rim_l = np.clip(np.exp(-((Din - 4)/3.2)**2)*np.clip(n[1]*1.3 + n[0]*.6, 0, 1)*1.5 + np.clip(e - 1.05, 0, 1)*.5*(Din > 0), 0, 1)
    ri = np.zeros((h, w, 4)); ri[..., :3] = ramp(.5 + rim_l*.7); ri[..., 3] = np.clip(rim_l + gb(rim_l, 7)*.9, 0, 1); sz = (round(w*scale), round(h*scale)); return im.resize(sz, Image.LANCZOS), Image.fromarray((ri*255).astype('u1'), 'RGBA').resize(sz, Image.LANCZOS)
def title():
    U = 560; s = [S_(), S_(), R_()]; k, t = glyph('確', U, 15), glyph('定', int(U*1.06), 16); y = 110
    return compose([(s[0], 100, y + 20, 4), (s[1], 430, y + 45, 1), (s[2], 745, y + 15, -2), (k, 1170, y - 12, 2), (t, 1700, y - 22, -2)], (860, 2440), 46)
def col(text, seed):
    U = 360; W = 580; y = 80; it = []
    for i, c in enumerate(text): m = glyph(c, int(U*(1.1 if i == 0 else 1)), 13); it.append((m, (W - m.shape[1])/2 + (-1)**i*6, y, (-1)**i*2)); y += m.shape[0] - 4
    return compose(it, (int(y + 130), W), 14, seed)
def save(im, n, q=88): os.makedirs(OUT, exist_ok=True); im.save(f'{OUT}/{n}.webp', quality=q, method=6, alpha_quality=92); print(n, im.size, os.path.getsize(f'{OUT}/{n}.webp')//1024, 'KB', flush=True)
if __name__ == '__main__':
    BLUE = ((40, 20, 130), (8, 0, 40))
    if not ONLY or 'gold' in ONLY: a, b = metal(title(), scale=1); save(a.resize((a.width//2, a.height//2), Image.LANCZOS), 'title_gold'); save(a.crop((560, 40, 1760, 840)), 'title_close', 84); save(b.resize((b.width//2, b.height//2), Image.LANCZOS), 'title_rim', 76)
    if not ONLY or 'rain' in ONLY: save(metal(title(), ((70, 0, 90), (14, 0, 30)), rain=True)[0], 'title_rain')
    if not ONLY or 'a' in ONLY: save(metal(col('超大当り', 1), BLUE, 30, 30, 11, 20, scale=.42)[0], 'col_a')
    if not ONLY or 'b' in ONLY: save(metal(col('荒野降臨', 2), BLUE, 30, 30, 11, 20, scale=.42)[0], 'col_b')
    # 試合の文字(match_fx.js)。撃破の数だけ台の色が変わる
    W = dict(k1=('撃破', ((120, 4, 6), (22, 0, 6))), k2=('二連撃破', ((150, 40, 0), (30, 6, 0))), k3=('三連撃破', BLUE), k4=('四連撃破', ((110, 0, 120), (20, 0, 34))), k5=('無双', ((130, 0, 0), (10, 0, 0))), best=('自己最高', BLUE))
    for n, (w, c) in W.items():
        if ONLY and n not in ONLY: continue
        g = [glyph(ch, 560, 4 if ch in '撃連最無' else 9) for ch in w]; x = 150; it = []          # 画の多い字は太らせすぎると潰れる
        for i, m in enumerate(g): it.append((m, x, 130 + (560 - m.shape[0])/2, (-1)**i*2)); x += m.shape[1] + 2
        save(metal(compose(it, (830, int(x + 150))), c, 44, 34, 11, 15, rain=n in ('k5', 'best'), scale=.3)[0], n)
