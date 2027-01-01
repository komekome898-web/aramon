"""効果音と短い曲を「仕上がった音」として焼くための道具(開発用。ゲームには読み込まない)。
   楽器=MuseScore General(MIT。apt の musescore-general-soundfont-lossless)を fluidsynth で鳴らす / 電子音=ここで式から作る /
   空間=作った残響 / 仕上げ=歪み・帯域ごとの圧縮・リミッター。全部 48kHz・ステレオ・float の配列 (n,2)。"""
import os, subprocess, tempfile, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR = 48000; SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
rng = np.random.default_rng(7)
N = lambda s: int(round(s*SR))
db = lambda d: 10**(d/20)
def T(s): return np.arange(N(s))/SR
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def pad(x, s): n = N(s); return x[:n] if len(x) >= n else np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])
def put(bed, x, at, g=1.0, pan=0.0):
    x = st(x)*g; i = N(at)
    if i < 0: x = x[-i:]; i = 0
    k = min(len(x), len(bed) - i)
    if k > 0: bed[i:i+k] += x[:k]*np.array([np.cos((pan + 1)*np.pi/4), np.sin((pan + 1)*np.pi/4)])*1.414
    return bed
def filt(x, kind, f, order=2): return sosfilt(butter(order, np.array(f)/(SR/2), kind, output='sos'), x, axis=0)
hp = lambda x, f, o=2: filt(x, 'high', f, o)
lp = lambda x, f, o=2: filt(x, 'low', f, o)
bp = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)
def shelf(x, f, d): return x + hp(x, f, 1)*(db(d) - 1)                    # 高い方を持ち上げる
def bell(x, a, b, d): return x + bp(x, a, b, 1)*(db(d) - 1)
def env(n, a, d, hold=0.0): t = np.arange(n)/SR; return np.minimum(1, t/max(a, 1e-4))*np.where(t < a + hold, 1, np.exp(-(t - a - hold)/d))
def noise(s): return rng.standard_normal((N(s), 2))*.35
def phase(f): return 2*np.pi*np.cumsum(f)/SR
def drive(x, g, mix=1.0):                                                 # 4倍で歪ませる(折り返しの濁りを出さない)
    y = resample_poly(x, 4, 1, axis=0)*g; y = np.tanh(y + .12) - np.tanh(.12); y = resample_poly(y, 1, 4, axis=0)[:len(x)]; return x*(1 - mix) + y*mix/np.tanh(min(g, 3))
def saw(f, n, ph=0.0):                                                    # 帯域制限したのこぎり波(f は周波数の配列か数)
    f = np.broadcast_to(f, n).astype(float); p = (ph + np.cumsum(f)/SR)%1; d = f/SR; y = 2*p - 1
    a = p < d; q = p[a]/d[a]; y[a] -= q + q - q*q - 1; b = p > 1 - d; q = (p[b] - 1)/d[b]; y[b] -= q*q + q + q + 1; return y
def supersaw(f, s, voices=9, det=.011, cut=(900, 9000)):
    n = N(s); o = np.zeros((n, 2)); f = np.broadcast_to(f, n)
    for i in range(voices): k = (i - voices//2)/(voices//2); w = saw(f*(1 + det*k), n, rng.random()); a = (i%2*2 - 1)*(.35 + .65*abs(k)); o += w[:, None]*np.array([1 - a*.8, 1 + a*.8])
    return lp(hp(o, max(60, .6*float(np.min(f)))), cut[1])/voices*1.5
def comp(x, thr, ratio, att=.004, rel=.09):
    lv = np.abs(x).max(1); h = max(1, SR//2000); k = lv[:len(lv)//h*h].reshape(-1, h).max(1); e = 0.0; out = np.empty(len(k)); aa, ar = np.exp(-h/SR/att), np.exp(-h/SR/rel)
    for i, v in enumerate(k): c = aa if v > e else ar; e = c*e + (1 - c)*v; out[i] = e
    d = 20*np.log10(out + 1e-7); g = np.minimum(0, (thr - d)*(1 - 1/ratio)); g = np.interp(np.arange(len(x)), np.arange(len(k))*h, g); return x*db(g)[:, None]
def limit(x, ceil=-1.0, look=.003, rel=.06):
    c = db(ceil); w = N(look); pk = np.abs(x).max(1); from_ = np.maximum(pk/c, 1)
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    need = maximum_filter1d(from_, 2*w + 1); h = 48; k = need[:len(need)//h*h].reshape(-1, h).max(1); r = np.exp(-h/SR/rel); e = 1.0; o = np.empty(len(k))
    for i, v in enumerate(k): e = max(v, 1 + (e - 1)*r); o[i] = e
    g = np.interp(np.arange(len(x)), np.arange(len(k))*h, o); return np.clip(x/uniform_filter1d(np.maximum(g, need), w)[:, None], -c, c)
def multiband(x, d=(0, 0, 0), thr=-17, ratio=2.6):
    lo = lp(x, 180, 2); hi = hp(x, 3200, 2); mid = x - lo - hi; return sum(comp(b, thr + o, ratio)*db(g) for b, o, g in ((lo, 2, d[0]), (mid, 0, d[1]), (hi, -7, d[2])))
_IR = {}
def verb(x, size=1.6, wet=.22, pre=.018, bright=7000):                    # 広間の残響。高い音ほど早く消える
    key = (size, bright)
    if key not in _IR:
        n = N(size*1.5); t = np.arange(n)/SR; r = np.random.default_rng(3); ir = np.zeros((n, 2))
        for a, b, k in ((120, 500, 1.15), (500, 2000, 1.0), (2000, 5000, .72), (5000, 14000, .42)): ir += bp(r.standard_normal((n, 2)), a, b)*np.exp(-6.9*t/(size*k))[:, None]
        for i in range(14): ir[N(.006 + .0062*i + .004*r.random()), i%2] += 5*np.exp(-i*.16)*(1 if r.random() > .4 else -1)
        ir = lp(hp(ir, 160), bright); _IR[key] = ir/np.sqrt((ir**2).sum()/2)
    x = st(x); w = np.stack([fftconvolve(hp(x, 180)[:, c], _IR[key][:, c]) for c in (0, 1)], 1); w = np.concatenate([np.zeros((N(pre), 2)), w]); o = np.zeros((max(len(w), len(x)), 2)); o[:len(x)] += x; o[:len(w)] += w*wet; return o
def wide(x, k): m = x.mean(1, keepdims=True); return m + (x - m)*k
def duck(x, at, depth=.55, rel=.16):                                      # 太鼓が鳴る瞬間だけ他を下げる
    g = np.ones(len(x))
    for a in at:
        i = N(a); n = min(N(rel*4), len(x) - i)
        if n > 0: t = np.arange(n)/SR; g[i:i+n] = np.minimum(g[i:i+n], 1 - depth*np.exp(-t/rel))
    return x*g[:, None]
def midi(tracks, bpm=120, tail=2.0):
    """tracks=[(プログラム番号 or 'drum:番号', [(拍, 音の高さ or [高さ…], 長さ(拍), 強さ)…])] を1本のステレオにして返す"""
    import mido; f = mido.MidiFile(ticks_per_beat=960); end = 0; ch = 0
    for prog, notes in tracks:
        tr = mido.MidiTrack(); f.tracks.append(tr); dr = isinstance(prog, str); c = 9 if dr else ch; ev = [(0, 0, mido.Message('program_change', channel=c, program=int(prog[5:]) if dr else prog)), (0, 0, mido.Message('control_change', channel=c, control=91, value=0))]
        if len(f.tracks) == 1: ev.append((0, 0, mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(bpm))))
        for at, p, d, v in notes:
            for q in (p if isinstance(p, (list, tuple)) else [p]): ev += [(round(at*960), 1, mido.Message('note_on', channel=c, note=int(q), velocity=int(min(127, v)))), (round((at + d)*960), 0, mido.Message('note_off', channel=c, note=int(q)))]; end = max(end, at + d)
        last = 0
        for t, _, m in sorted(ev, key=lambda e: (e[0], e[1])): tr.append(m.copy(time=t - last)); last = t
        if not dr: ch += 1; ch += ch == 9
    with tempfile.TemporaryDirectory() as d:
        f.save(d + '/a.mid'); subprocess.run(['fluidsynth', '-ni', '-g', '0.5', '-r', str(SR), '-R', '0', '-C', '0', '-O', 'float', '-T', 'wav', '-F', d + '/a.wav', SF, d + '/a.mid'], check=True, capture_output=True); x = load(d + '/a.wav')
    return pad(x, end*60/bpm + tail)
def load(p, ss=None, t=None):
    a = subprocess.run(['ffmpeg', '-v', 'error', *(['-ss', str(ss)] if ss else []), *(['-t', str(t)] if t else []), '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout; return np.frombuffer(a, 'f4').reshape(-1, 2).astype(float)
def speed(x, r): from fractions import Fraction; q = Fraction(r).limit_denominator(40); return resample_poly(x, q.denominator, q.numerator, axis=0)
def ride(x, pts):                                                         # 仕上げた後の音量の手直し [(秒, dB)…]。山の前を空けて、山を立たせる
    t = np.arange(len(x))/SR; return x*db(np.interp(t, [p[0] for p in pts], [p[1] for p in pts]))[:, None]
def norm(x, pk=-1.0): return x/max(1e-9, np.abs(x).max())*db(pk)
def save(p, x, kbps=128):
    os.makedirs(os.path.dirname(p), exist_ok=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', *(['-ar', '44100', '-b:a', f'{kbps}k'] if p.endswith('.mp3') else []), p], input=x.astype('f4').tobytes(), check=True)
