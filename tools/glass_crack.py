"""割れたスマホの画面を焼く: python3 tools/glass_crack.py [--out フォルダ]
   ひびの決まり(本物の割れ方): 当たった点から放射状に走る / 途中で枝分かれする / 既にあるひびに当たると止まる / 当たった点の近くだけ輪のひびが入り粉になる。
   見え方: 割れ目は線ではなく、斜めの断面が白く光る細い帯。ガラスの片ごとに傾きが違い、下の絵がずれて見え、映り込みも片ごとに途切れる。
   出力(images/gacha/): glass1/glass2=ひびの光(重ねる) / glass1_d/glass2_d=片ごとのずれ(R=x G=y B=明るさ。128が0) / glass_dead=消えた画面に映る部屋の光 / lcd=液晶の壊れ"""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as gb, label, distance_transform_edt as edt, zoom
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'images/gacha'; W, H, Q = 1600, 740, 2; rng = np.random.default_rng(23)
U = rng.uniform; occ = np.zeros((H, W), np.int32); CR = []          # CR: (点列, 太さ, 世代)
def grow(x, y, a, L, w, gen, skip=10, wander=.05):
    pts = [(x, y)]; bend = rng.normal(0, .0022); me = len(CR) + 1; cells = []; n = 0
    while n*3 < L:
        if U() < .030: a += rng.normal(0, .26)                        # たまに折れる
        a += bend + rng.normal(0, wander*.35); x += np.cos(a)*3; y += np.sin(a)*3; n += 1; pts.append((x, y)); i, j = int(y), int(x)
        if not (0 <= i < H and 0 <= j < W): break
        if n > skip and occ[i, j] and occ[i, j] != me: break          # 既にあるひびで止まる
        cells.append((i, j))
        if gen < 3 and n > 14 and U() < (.013 if gen == 0 else .009): kids.append((x, y, a + rng.choice([-1, 1])*U(.28, .85), L*U(.25, .7)*(1 - n*3/L*.5), w*.62, gen + 1))
    for i, j in cells: occ[max(0, i - 1):i + 2, max(0, j - 1):j + 2] = me
    CR.append((np.array(pts), w, gen))
def impact(cx, cy, n, power):
    global kids; base = U(0, 6.28); angs = base + (np.arange(n) + rng.normal(0, .26, n))*2*np.pi/n; kids = []; order = rng.permutation(n); rays = []
    for k in order: L = power*(U(1.2, 2.6) if k%2 == 0 else U(.25, .9)); i0 = len(CR); grow(cx + np.cos(angs[k])*7, cy + np.sin(angs[k])*7, angs[k], L, U(1.1, 2.4), 0); rays.append((angs[k], CR[i0][0]))
    while kids: q = kids.pop(0); grow(*q)
    rays.sort(key=lambda r: r[0]%6.283); r = 15.                      # 輪のひび: 隣どうしの放射を、まっすぐな短い線で結ぶ
    while r < power*.50:
        for i in range(n):
            if U() > np.exp(-r/(power*.17))*1.15: continue
            A, B = rays[i][1], rays[(i + 1)%n][1]; ka, kb = int(r*U(.86, 1.14)/3), int(r*U(.86, 1.14)/3)
            if ka < len(A) and kb < len(B):
                p, q = A[ka], B[kb]; m = (p + q)/2; out_ = m - np.array([cx, cy]); m = m + out_*U(-.03, .10); t = np.linspace(0, 1, 9)[:, None]; c = (1 - t)**2*p + 2*t*(1 - t)*m + t*t*q + rng.normal(0, .7, (9, 2)); CR.append((c, U(.7, 1.5), 1))
        r *= U(1.20, 1.42)
def noise1(n, s): return gb(rng.standard_normal(n + 60), s)[30:30 + n]*np.sqrt(s)*1.9
def render(cracks, impacts, name):
    w, h = W*Q, H*Q; line = Image.new('L', (w, h)); dl = ImageDraw.Draw(line); face = np.zeros((h, w), 'f4'); dark = Image.new('L', (w, h)); dd = ImageDraw.Draw(dark); core = Image.new('L', (w, h)); dc = ImageDraw.Draw(core); L0 = np.array([-.55, -.83]); fi = Image.new('L', (w, h)); df = ImageDraw.Draw(fi)
    for pts, wd, gen in cracks:
        p = pts*Q; n = len(p)
        if n < 3: continue
        g = np.gradient(p, axis=0); nr = np.stack([-g[:, 1], g[:, 0]], 1)/np.maximum(1e-6, np.hypot(*g.T))[:, None]; lit = nr@L0; taper = np.clip(np.minimum(1, (n - np.arange(n))/max(6, n*.35)), .15, 1); nz = noise1(n, 5); side = 1 if rng.random() < .5 else -1
        fw = np.clip((3.0 + 5.5*np.abs(noise1(n, 14)) + 2*nz)*wd*taper*.9, .4, 26)                   # 断面の帯の幅: 場所によって広がったり消えたりする
        for i in range(n - 1):
            dl.line([tuple(p[i]), tuple(p[i + 1])], fill=255, width=max(1, int(round(1.1*Q)))); v = np.clip(.30 + .55*abs(lit[i]) + .35*nz[i], .06, 1)*taper[i]; a, b = p[i], p[i + 1]; s0, s1 = nr[i]*fw[i]*side, nr[i + 1]*fw[i + 1]*side
            df.polygon([tuple(a), tuple(b), tuple(b + s1), tuple(a + s0)], fill=int(np.clip(36 + 128*np.clip(lit[i]*side*.6 + .4 + .35*nz[i], 0, 1), 0, 190)*taper[i])); q = nr[i]*(-side)*1.6*Q; dd.line([tuple(a + q), tuple(b + q)], fill=int(190*taper[i]), width=max(1, int(wd*1.5*Q*.8))); dc.line([tuple(a), tuple(b)], fill=int(255*v), width=max(1, int(round((.45 + wd*.42*taper[i])*Q))))
    for cx, cy, R in impacts:                                         # 当たった所: 細かい粉と、ごく小さい片
        for _ in range(int(R*26)): r = R*Q*rng.random()**1.4*1.5; a = U(0, 6.283); x, y = cx*Q + np.cos(a)*r, cy*Q + np.sin(a)*r; s = U(1, 5.5)*Q*.6*(1.2 - r/(R*Q*1.6)); t = U(0, 6.28); tri = [(x + np.cos(t + k*2.1)*s*U(.4, 1.3), y + np.sin(t + k*2.1)*s*U(.4, 1.3)) for k in range(3)]; (dc if U() < .45 else df).polygon(tri, fill=int(U(40, 255)*(1 - r/(R*Q*1.7)))) if r < R*Q*1.6 else None
        for _ in range(70): r = R*Q*(1 + 5*rng.random()**2); a = U(0, 6.283); x, y = cx*Q + np.cos(a)*r, cy*Q + np.sin(a)*r; s = U(.5, 1.7)*Q; dc.ellipse([x - s, y - s, x + s, y + s], fill=int(U(60, 220)))
    A = lambda im: np.asarray(im).astype('f4')/255
    face = gb(A(fi), 1.0); stri = .75 + .5*gb(np.random.default_rng(2).standard_normal((h, w)), (.8, 3))*2; face *= np.clip(stri, .3, 1.5); core = gb(A(core), .55)*1.25; bloom = gb(core, 7)*.55; dark = gb(A(dark), .9)
    lum = np.clip(core + face*.80 + bloom, 0, 1); al = np.clip(np.maximum(lum, dark*.72), 0, 1); col = np.clip(lum/np.maximum(al, 1e-3), 0, 1)
    yy, xx = np.mgrid[0:h, 0:w]; hue = np.stack([.5 + .5*np.sin(xx*.011 + yy*.017 + k) for k in (0, 2.1, 4.2)], -1); rgb = col[..., None]*(np.array([.93, .98, 1.0]) + (hue - .5)*.20*face[..., None])          # 断面にうっすら虹
    im = np.concatenate([np.clip(rgb, 0, 1), al[..., None]], -1); save(Image.fromarray((im*255).astype('u1'), 'RGBA').resize((W, H), Image.LANCZOS), name, 86)
    # 片ごとの傾き: 下の絵のずれと明るさ
    lab, n = label(np.asarray(line.resize((W, H), Image.BILINEAR)) < 70); d, (iy, ix) = edt(lab == 0, return_indices=True); lab = lab[iy, ix]; area = np.bincount(lab.ravel(), minlength=n + 1); r2 = np.random.default_rng(9); k = np.clip(1.5 - area/90000, .25, 1.3); dx, dy, sh = r2.normal(0, 3.4, n + 1)*k, r2.normal(0, 3.4, n + 1)*k, r2.normal(0, .075, n + 1)*k
    y1, x1 = np.mgrid[0:H, 0:W]; tx, ty = r2.normal(0, 1, n + 1), r2.normal(0, 1, n + 1); grad = (tx[lab]*(x1/W - .5) + ty[lab]*(y1/H - .5))*.10; near = np.exp(-edt(np.asarray(line.resize((W, H), Image.BILINEAR)) < 70)/5)*.05; B = sh[lab] + grad + near
    m = np.stack([128 + dx[lab]*12, 128 + dy[lab]*12, 128 + B*400], -1); Image.fromarray(np.clip(m, 0, 255).astype('u1')).resize((W//2, H//2), Image.NEAREST).save(f'{OUT}/{name}_d.webp', lossless=True, method=6); print(name + '_d', n, '片', os.path.getsize(f'{OUT}/{name}_d.webp')//1024, 'KB')
    return lab, tx, ty, im
def save(im, n, q=82): im.save(f'{OUT}/{n}.webp', quality=q, method=6, alpha_quality=90); print(n, im.size, os.path.getsize(f'{OUT}/{n}.webp')//1024, 'KB')
os.makedirs(OUT, exist_ok=True); I1, I2 = (1010, 262, 30), (372, 540, 22)
impact(I1[0], I1[1], 23, 620); one = list(CR); render(one, [I1], 'glass1'); impact(I2[0], I2[1], 17, 430); lab, tx, ty, im = render(CR, [I1, I2], 'glass2')
# 消えた画面: 黒いガラスに部屋の明かりがぼんやり映り、片ごとに途切れて角度が変わる
y, x = np.mgrid[0:H, 0:W]/np.array([H, W])[:, None, None]; X, Y = x + tx[lab]*.10, y + ty[lab]*.10; win = np.exp(-((X*1.0 + Y*.42 - .46)/.10)**2)*.9 + np.exp(-((X + Y*.42 - .74)/.035)**2)*.55 + .25*np.exp(-((Y - .05)/.3)**2); r3 = np.random.default_rng(4); k = np.clip(win*(.75 + .5*r3.random(lab.max() + 1)[lab]), 0, 1.3)
base = np.stack([.012 + .115*k, .014 + .128*k, .020 + .150*k], -1); smud = gb(r3.standard_normal((H, W)), 22)*22; base *= np.clip(1 + .35*smud, .5, 1.6)[..., None]; base = base*255 + r3.normal(0, 1.3, (H, W, 1)); save(Image.fromarray(np.clip(base, 0, 255).astype('u1')), 'glass_dead', 93)
# 液晶の壊れ: 当たった所から黒いにじみ(縁は紫と青)、縦の色の線、帯状の欠け
n = sum(zoom(r3.standard_normal((int(6*2**o) + 2, int(13*2**o) + 2)), (H/(int(6*2**o) + 2), W/(int(13*2**o) + 2)), order=3)[:H, :W]/1.9**o for o in range(5)); R = np.minimum(np.hypot(x*W - I1[0], (y*H - I1[1])*1.1)/240, np.hypot(x*W - I2[0], (y*H - I2[1])*1.1)/150) + n*.20; a = np.clip((1 - R)*7, 0, 1); ed = np.exp(-((R - 1.0)/.055)**2); ed2 = np.exp(-((R - 1.10)/.05)**2); rgb = np.zeros((H, W, 3)); rgb += ed[..., None]*np.array([.22, .05, .42]) + ed2[..., None]*np.array([.05, .12, .48]); al = np.maximum(a, np.maximum(ed*.85, ed2*.5))
for _ in range(34):
    c = int(r3.choice([I1[0], I2[0], int(r3.uniform(0, W))]) + r3.normal(0, 70)); wd = int(r3.choice([1, 1, 2, 3, 5]))
    if 0 <= c < W - 6: q = np.array([(0, 1, .35), (1, .1, .8), (.2, .9, 1), (1, 1, 1), (.05, .1, 1), (1, .15, .1), (0, 0, 0)][r3.integers(7)], float); y0 = 0 if r3.random() < .75 else int(I1[1]); rgb[y0:, c:c + wd] = q; al[y0:, c:c + wd] = np.maximum(al[y0:, c:c + wd]*0, r3.uniform(.6, .95))
yb = int(H*.735); rgb[yb:yb + 26] = rgb[yb:yb + 26]*.3; al[yb:yb + 26] = np.maximum(al[yb:yb + 26], .82); save(Image.fromarray((np.clip(np.concatenate([rgb, al[..., None]], -1), 0, 1)*255).astype('u1'), 'RGBA'), 'lcd', 86)
