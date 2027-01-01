/* ガチャの「止まる・壊れる・鳴る」演出と音(担当: この1ファイル)。
   【約束】ここの強い演出(フリーズ / クラッシュ / 一発告知)は、SSRが本当に出ているときだけ流す。
   外れを当たりに見せる使い方をしない。強い光は1秒3回まで。本物の故障と間違えて閉じられないよう、止める時間は短くする。
   絵は gfxDraw(t) が時刻だけから描く(同じ時刻なら同じ絵)。音は始まる前にまとめて予約し、止める瞬間は出口の音量を0にする。 */
const GACHA_FX = { on:false };                                     // false の間は従来の演出のまま(発注者の確認待ち)
const GACHA_FX_RATE = { freeze:40, crash:35, flash:5, none:20 };   // SSRが出たときに、どれを流すか(%)
const GFX_T = {
  stop:1.30,                                                       // 回し始めてから止まるまで(秒。色が虹になる前)
  freeze:{ still:1.10, off:0.30, heart:1.90, end:2.45 },           // 静止 → 画面が消える → 鼓動 → 確定
  crash:{ hits:[1.00, 1.36, 1.72], burst:2.10, end:2.18 },         // 乱れる → 3回ひびが入る → 割れる → 確定
  flash:{ end:0.10 },
  fin:6.00, stamp:0.74,                                            // 確定の一幕の長さ / 文字が当たる時刻
};
// 確定の一幕の区切り(光ってからの秒数)。**tools/sfx/gacha.py の finale() と同じ値**(変えたら両方直して焼き直す)
const GFX_F = { pull:0.50, stamp:0.74, stop:1.50, go:2.60, hits:[3.60, 3.88, 4.16], land:4.50 };
const gfxState = { kind:null, t0:0, snap:null, raf:0, done:null, out:null, tail:0 };
const gfxRnd = (i)=>{ const x = Math.sin(i*127.1 + 311.7)*43758.5453; return x - Math.floor(x); };
const gfxSeg = (t, a, b)=> Math.max(0, Math.min(1, (t - a)/(b - a)));

/* ---------- 音 ---------- */
// 演出1回ぶんの出口。短い山びこ付き。cut() で一瞬で無音にできる
function gfxBus(dry){
  const c = actx, inp = c.createGain(), out = c.createGain(), d = c.createDelay(0.5), fb = c.createGain(), wet = c.createGain();
  d.delayTime.value = 0.13; fb.gain.value = 0.34; wet.gain.value = dry ? 0 : 0.26;
  inp.connect(out); inp.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(out); out.connect(seGain);
  return { inp, out, cut:(t)=>{ out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(1, t); out.gain.linearRampToValueAtTime(0, t + 0.006); } };
}
function gfxPlay(bus, list){
  if(!actx || !bus || audioSettings.se <= 0.005) return;
  const keep = seGain, boost = seCurrentBoost; seGain = bus.inp; seCurrentBoost = 1;
  try{ list(actx.currentTime + 0.01); } finally { seGain = keep; seCurrentBoost = boost; }
}
// 金属の鳴り(わずかにずれた倍音)。trem=震えの速さ
function gfxBell(t, f, dur, vol, trem){
  const g = actx.createGain(); g.connect(seGain);
  g.gain.setValueAtTime(1, t);
  if(trem){ const l = actx.createOscillator(), lg = actx.createGain(); l.type = 'triangle'; l.frequency.value = trem; lg.gain.value = 0.42; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + dur + .1); }
  [[1, 1], [2.003, .55], [2.76, .30], [4.02, .22], [5.43, .12]].forEach(([r, a])=>{
    if(f*r > 15000) return;
    const o = actx.createOscillator(), e = actx.createGain(); o.frequency.value = f*r; o.connect(e); e.connect(g);
    e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(vol*a, t + .003); e.gain.exponentialRampToValueAtTime(.0008, t + dur/(1 + .35*(r - 1)));
    o.start(t); o.stop(t + dur + .05); });
}
/* 仕上げた音(audio/gacha/。tools/sfx/gacha.py で焼く)。読めていない間だけ、下の合成音(GFX_SE)が代わりに鳴る */
const GFX_TRK = {}; let gfxTrkAsked = false;
function gfxTrkLoad(){
  if(gfxTrkAsked || !actx) return; gfxTrkAsked = true;
  ['spin', 'step1', 'step2', 'step3', 'orb', 'orb_sr', 'freeze', 'broken', 'finale', 'jackpot'].forEach((n)=>
    fetch(`audio/gacha/${n}.mp3`).then((r)=>{ if(!r.ok) throw 0; return r.arrayBuffer(); }).then((a)=> actx.decodeAudioData(a)).then((b)=>{ GFX_TRK[n] = b; if(n === 'jackpot' && GFX_JACK.want) gfxJackpotStart(); }).catch(()=>{}));
}
// 鳴らせたら true。t が過ぎていたら(音の頭が先に要る物)途中から鳴らす
function gfxTrk(n, t, vol, rate){
  const b = GFX_TRK[n]; if(!b) return false; const s = actx.createBufferSource(), g = actx.createGain(), late = Math.max(0, actx.currentTime - t); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = vol; s.connect(g); g.connect(seGain); s.start(t + late, late); return true;
}
const GFX_SE = {
  lever(t){ seNoise(t, {dur:.05, vol:.55, filterType:'bandpass', filterFreq:1900}); seTone(t, {freq:210, freqEnd:62, dur:.16, type:'triangle', vol:.6}); seNoise(t + .07, {dur:.04, vol:.3, filterType:'bandpass', filterFreq:3200}); },
  // 回転: だんだん速く・高くなる刻み + 下から持ち上がる唸り + 色が上がるたびの和音
  spin(t, steps){
    GFX_SE.lever(t); 
    for(let k = 0, x = .12; x < 2.34; k++){ const p = x/2.4, f = 420*Math.pow(2, p*2.1); seTone(t + x, {freq:f, freqEnd:f*1.12, dur:.045, type:'square', vol:.05 + .10*p, attack:.002}); seNoise(t + x, {dur:.018, vol:.05 + .08*p, filterType:'highpass', filterFreq:5200}); x += .19*Math.pow(1 - p, 1.5) + .036; }
    seTone(t + .1, {freq:58, freqEnd:232, dur:2.3, type:'sawtooth', vol:.10, attack:1.9}); seTone(t + .1, {freq:87.5, freqEnd:351, dur:2.3, type:'sawtooth', vol:.06, attack:1.9});
    seNoiseLfo(t, {dur:2.4, volStart:.01, volEnd:.20, filterType:'bandpass', filterFreq:300, filterEnd:5200, lfoFreq:9, lfoDepth:.3});
    const N = [523, 659, 784, 1047];
    for(let i = 1; i < steps; i++){ const x = t + i*2.4/(1.18*steps); [1, 1.25, 1.5].forEach((r)=> gfxBell(x, N[i]*r, .5 + .2*i, .10 + .03*i)); seNoise(x, {dur:.25, vol:.10 + .05*i, filterType:'highpass', filterFreq:4200}); }
    seTone(t + 2.4, {freq:150, freqEnd:40, dur:.5, type:'sine', vol:.7}); seNoise(t + 2.4, {dur:.5, vol:.28, filterType:'lowpass', filterFreq:5200, filterEnd:300}); 
  },
  // 玉が落ちるたびに音階を1つずつ上がる。良い物ほど長く明るい
  orb(t, i, rank){
    const S = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760], f = S[Math.min(9, i)];
    seTone(t, {freq:f*.5, freqEnd:f*.25, dur:.09, type:'triangle', vol:.26}); gfxBell(t, f, rank > 1 ? 1.1 : .32, rank > 2 ? .26 : rank > 1 ? .22 : .13);
    
    if(rank > 1){ [1.5, 2, 3].forEach((r, k)=> gfxBell(t + .05*(k + 1), f*r, .8, .12)); seNoise(t, {dur:.5, vol:.13, filterType:'highpass', filterFreq:6500}); }
  },
  // 画面が消える
  off(t){ seNoise(t, {dur:.05, vol:.5, filterType:'highpass', filterFreq:3000}); seTone(t, {freq:2600, freqEnd:46, dur:.26, type:'sawtooth', vol:.34}); seTone(t + .02, {freq:90, freqEnd:30, dur:.5, type:'sine', vol:.7}); },
  heart(t){ seTone(t, {freq:72, freqEnd:38, dur:.18, type:'sine', vol:.95}); seTone(t + .17, {freq:60, freqEnd:34, dur:.24, type:'sine', vol:.7}); },
  // 確定の音「キュイン」。下から突き上げて、高い金属音が震えながら残る
  kyuin(t){
    
    [1, 1.007, 1.5].forEach((r, i)=> seTone(t, {freq:620*r, freqEnd:3520*r, dur:.13, type:i === 2 ? 'square' : 'sawtooth', vol:i === 2 ? .10 : .22, attack:.02}));
    const p = t + .125; gfxBell(p, 1760, 1.9, .34, 17); gfxBell(p + .004, 2637, 1.6, .22, 17); gfxBell(p + .01, 3520, 1.1, .12, 23);
    [880, 1319, 1760].forEach((f)=> seTone(p, {freq:f, dur:.55, type:'sawtooth', vol:.07}));
    seTone(p, {freq:120, freqEnd:36, dur:.7, type:'sine', vol:.85}); seNoise(p, {dur:.9, vol:.16, filterType:'highpass', filterFreq:7000});
  },
  stamp(t){ seTone(t, {freq:170, freqEnd:38, dur:.45, type:'sine', vol:.95}); seNoise(t, {dur:.16, vol:.55, filterType:'lowpass', filterFreq:3600, filterEnd:300}); [523, 659, 784, 1047].forEach((f)=>{ seTone(t, {freq:f, dur:.9, type:'sawtooth', vol:.085, attack:.006}); seTone(t, {freq:f*2.005, dur:.7, type:'square', vol:.03}); });
    for(let i = 0; i < 14; i++) gfxBell(t + .10 + i*.062, [1047, 1319, 1568, 2093, 2637, 3136, 4186][i%7]*(i > 6 ? 1.0 : .5), .35, .09); },
  // 確定の光から獲得の曲へ渡す駆け上がり(ここで音が細ると気持ちが切れる)
  lift(t, dur){ for(let i = 0, n = 15; i < n; i++){ const p = i/n, x = t + dur*p; seNoise(x, {dur:.07, vol:.10 + .28*p, filterType:'bandpass', filterFreq:1700 + 1600*p}); gfxBell(x, [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568, 1760, 1976, 2093][i], .22, .07 + .10*p); }
    seTone(t, {freq:131, freqEnd:523, dur, type:'sawtooth', vol:.13, attack:dur*.8}); },
  glitch(t, dur){
    
    for(let i = 0, x = 0; x < dur; i++){ const r = gfxRnd(i + 5), d = .03 + .05*gfxRnd(i + 40); if(r > .22){ seTone(t + x, {freq:90 + 1500*r*r, dur:d, type:'square', vol:.30, attack:.001}); seNoise(t + x, {dur:d, vol:.45*r, filterType:'bandpass', filterFreq:600 + 5000*gfxRnd(i + 9)}); } x += d + .012; } },
  crack(t, n){ seNoise(t, {dur:.07, vol:.75, filterType:'highpass', filterFreq:2200}); seTone(t, {freq:130 - n*14, freqEnd:36, dur:.34, type:'sine', vol:.95}); for(let i = 0; i < 4 + n*3; i++) seNoise(t + .03 + i*.022, {dur:.02, vol:.24, filterType:'bandpass', filterFreq:3000 + 4500*gfxRnd(i + n*17)}); },
  shatter(t){ seNoise(t, {dur:.9, vol:.62, filterType:'highpass', filterFreq:2600}); seTone(t, {freq:150, freqEnd:32, dur:.6, type:'sine', vol:.95}); for(let i = 0; i < 26; i++) gfxBell(t + .02 + .75*gfxRnd(i)*gfxRnd(i + 60), 2200 + 4200*gfxRnd(i + 90), .22, .07); },
};
/* 獲得画面で鳴り続ける大当たりの曲(自作。ハ長調 176拍/分、4小節を繰り返す)。1回だけ焼いて使い回す */
const GFX_JACK = { bar:60/176*4, bars:4, buf:null, src:null, busy:false, want:false };
function gfxJackpotScore(t0){
  const b = 60/176, s = b/4, CH = [[261.6, 329.6, 392], [392, 493.9, 587.3], [440, 523.3, 659.3], [349.2, 440, 523.3]];
  const LEAD = [[0, 784, 2], [2, 1047, 2], [4, 1319, 3], [7, 1175, 1], [8, 1319, 2], [10, 1568, 6], [16, 1568, 2], [18, 1397, 1], [19, 1319, 1], [20, 1175, 4], [24, 1319, 2], [26, 1175, 2], [28, 988, 4],
    [32, 1319, 2], [34, 1319, 1], [35, 1480, 1], [36, 1760, 4], [40, 1568, 2], [42, 1319, 2], [44, 1047, 4], [48, 1397, 2], [50, 1568, 2], [52, 1760, 2], [54, 1976, 2], [56, 2093, 8]];
  for(let bar = 0; bar < 4; bar++){ const c = CH[bar], t = t0 + bar*b*4;
    for(let i = 0; i < 16; i++){ const f = c[[0, 1, 2, 1][i%4]]*(i%8 > 3 ? 4 : 2); gfxBell(t + i*s, f, .16, .055); seNoise(t + i*s, {dur:.02, vol:i%2 ? .05 : .09, filterType:'highpass', filterFreq:8000}); }
    for(let i = 0; i < 4; i++){ seTone(t + i*b, {freq:150, freqEnd:42, dur:.16, type:'sine', vol:.62}); seTone(t + (i + .5)*b, {freq:c[0]/2, dur:.13, type:'sawtooth', vol:.15}); if(i%2) seNoise(t + i*b, {dur:.10, vol:.28, filterType:'bandpass', filterFreq:1900}); }
    c.forEach((f)=>{ [0, 1.5, 3].forEach((q)=> seTone(t + q*b, {freq:f*2, dur:b*.9, type:'sawtooth', vol:.045, attack:.008})); }); }
  LEAD.forEach(([at, f, n])=>{ const t = t0 + at*s, d = n*s*1.05; seTone(t, {freq:f, dur:d, type:'square', vol:.085, attack:.006}); seTone(t, {freq:f*1.006, dur:d, type:'sawtooth', vol:.075, attack:.006}); gfxBell(t, f, Math.max(.2, d), .05); });
}
function gfxJackpotBake(){
  if(GFX_JACK.buf || GFX_JACK.busy || !actx) return; GFX_JACK.busy = true;
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, len = GFX_JACK.bar*GFX_JACK.bars, sr = actx.sampleRate;
  const off = new OC(1, Math.round(sr*len), sr), a = actx, g = seGain, b = seCurrentBoost;
  actx = off; seGain = off.createGain(); seGain.connect(off.destination); seCurrentBoost = 1;
  try{ gfxJackpotScore(0); } finally { actx = a; seGain = g; seCurrentBoost = b; }
  off.startRendering().then((buf)=>{ GFX_JACK.buf = buf; GFX_JACK.busy = false; if(GFX_JACK.want) gfxJackpotStart(); }).catch(()=>{ GFX_JACK.busy = false; });
}
function gfxJackpotStart(){
  GFX_JACK.want = true; if(!actx || audioSettings.se <= .005 || GFX_JACK.src) return; const tk = GFX_TRK.jackpot; if(!tk && !GFX_JACK.buf) return gfxJackpotBake();
  const s = actx.createBufferSource(); s.buffer = tk || GFX_JACK.buf; s.loop = true; if(tk){ s.loopStart = 6; s.loopEnd = 6 + 32*60/172; }   // 8小節(172拍/分)ぶんを、途中の同じ所どうしでつなぐ
  const g = actx.createGain(); g.gain.value = tk ? .9 : 1.55; s.connect(g); g.connect(seGain); s.start(); GFX_JACK.src = s;
}
function gfxJackpotStop(){ GFX_JACK.want = false; if(GFX_JACK.src){ try{ GFX_JACK.src.stop(); }catch(e){} GFX_JACK.src = null; } }

/* ---------- 流れ ---------- */
function gachaFxPick(results){
  if(!GACHA_FX.on || !results.some((r)=> r.kind === 'skin' && r.rarity === 'SSR')) return null;
  let x = Math.random()*100; for(const k in GACHA_FX_RATE){ if((x -= GACHA_FX_RATE[k]) < 0) return k === 'none' ? null : k; }
  return null;
}
// 回し始めの音。止まる演出が決まっているときは、その時刻に呼ばれて音も絵も止める
function gachaFxSpin(kind, results){
  results.forEach((r)=>{ if(r.rarity === 'SSR' && window.__aramonMon3D) window.__aramonMon3D.preloadSkin(skinMeta(r.skinId).element, r.skinId); });   // 獲得画面に前のモンスターが一瞬残らないように
  gfxArtWarm((results.find((r)=> r.kind === 'skin' && r.rarity === 'SSR') || {}).skinId); gfxTrkLoad(); const top = results.reduce((a, r)=> Math.max(a, RARITY_RANK[gachaEffRarity(r)] - RARITY_RANK.N), 0), bus = actx ? gfxBus(GFX_TRK.spin) : null; gfxState.out = bus;
  gfxPlay(bus, (t)=>{ if(!gfxTrk('spin', t, .9)) return GFX_SE.spin(t, top + 1); for(let i = 1; i <= Math.min(3, top); i++) gfxTrk('step' + i, t + i*2.4/(1.18*(top + 1)), .62 + .1*i); });
}
function gachaFxOrbs(orbs){ const bus = actx ? gfxBus(GFX_TRK.orb) : null, UP = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9]; gfxState.out = bus;
  gfxPlay(bus, (t)=> orbs.forEach((o, i)=>{ const k = orbs.length > 1 ? Math.min(9, i) : 5, rk = RARITY_RANK[o.rarity] - RARITY_RANK.N, x = t + i*.15 + .30; if(!gfxTrk(rk > 1 ? 'orb_sr' : 'orb', x, rk > 1 ? .85 : .42 + .1*rk, Math.pow(2, UP[k]/12*(rk > 1 ? .5 : 1)))) GFX_SE.orb(x, k, rk); })); }
function gachaFxMute(){ if(gfxState.out && actx) gfxState.out.cut(actx.currentTime); gfxState.out = null; }
function gachaFxRun(kind, done){
  const ov = document.getElementById('ssrPromoteOverlay'), T = GFX_T[kind], src = document.getElementById('gachaCanvas');
  let cv = document.getElementById('gachaFx'); if(!cv){ cv = document.createElement('canvas'); cv.id = 'gachaFx'; cv.className = 'gacha-fx'; ov.appendChild(cv); cv.addEventListener('click', (e)=>{ e.stopPropagation(); gachaFxSkip(); }); }
  ['ssrPromoteVideo', 'ssrPromoteTapImg', 'ssrPromoteSkip'].forEach((id)=> document.getElementById(id).classList.add('hidden'));
  gachaFxMute();
  const snap = document.createElement('canvas'); snap.width = src.width || 2; snap.height = src.height || 2; const sg = snap.getContext('2d'); sg.fillStyle = '#090d17'; sg.fillRect(0, 0, snap.width, snap.height); if(src.width) sg.drawImage(src, 0, 0);
  Object.assign(gfxState, { kind, t0:performance.now(), snap, done, tint:null, cells:null });
  ov.style.pointerEvents = ''; ov.classList.add('is-fx'); ov.classList.remove('hidden'); cv.classList.remove('hidden');
  // 曲も同時に止める。獲得画面へ移ってから戻す
  if(actx && bgmGain){ const t = actx.currentTime; bgmGain.gain.cancelScheduledValues(t); bgmGain.gain.setValueAtTime(audioSettings.bgm, t); bgmGain.gain.linearRampToValueAtTime(0, t + .008); }
  const bus = actx ? gfxBus(GFX_TRK.finale) : null; gfxState.out = bus;
  gfxPlay(bus, (t)=>{
    if(kind === 'freeze' && !gfxTrk('freeze', t + T.still, 1)){ GFX_SE.off(t + T.still); GFX_SE.heart(t + T.heart); }
    if(kind === 'crash' && !gfxTrk('broken', t, 1)){ GFX_SE.glitch(t, T.hits[0] - .06); T.hits.forEach((h, i)=> GFX_SE.crack(t + h, i)); GFX_SE.shatter(t + T.burst); }
    if(gfxTrk('finale', t + T.end - .30, 1)) return;
    GFX_SE.kyuin(t + T.end - .12); GFX_SE.stamp(t + T.end + GFX_F.stamp); GFX_SE.off(t + T.end + GFX_F.stop); GFX_SE.shatter(t + T.end + GFX_F.go); GFX_F.hits.forEach((x, i)=> GFX_SE.crack(t + T.end + x, i)); GFX_SE.kyuin(t + T.end + GFX_F.land - .12); GFX_SE.stamp(t + T.end + GFX_F.land); GFX_SE.lift(t + T.end + GFX_T.fin - .95, .95); });
  const frame = ()=>{
    if(gfxState.kind !== kind) return; const t = (performance.now() - gfxState.t0)/1000, q = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w*q), H = Math.round(h*q);
    if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; } const g = cv.getContext('2d'); g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h); gfxDraw(g, w, h, kind, t, gfxState);
    if(t >= T.end + GFX_T.fin) return gachaFxEnd(); gfxState.raf = requestAnimationFrame(frame); };
  cancelAnimationFrame(gfxState.raf); frame();
}
// 確定の光が出てからのタップは獲得画面へ。それより前は「反応しない」のが演出なので受け付けない
function gachaFxSkip(){ const T = GFX_T[gfxState.kind]; if(T && (performance.now() - gfxState.t0)/1000 > T.end + .6) gachaFxEnd(); }
function gachaFxEnd(){
  if(!gfxState.kind) return; const done = gfxState.done; gfxState.kind = null; gfxState.done = gfxState.snap = gfxState.tint = null; cancelAnimationFrame(gfxState.raf);
  const ov = document.getElementById('ssrPromoteOverlay'), cv = document.getElementById('gachaFx');
  // 白い最後の1コマを重ねたまま獲得画面を始め、薄れて入れ替わる(間に暗い画面を挟むと点滅になる)
  const close = ()=>{ if(gfxState.kind) return; ov.classList.add('hidden'); ov.classList.remove('is-fx'); ov.style.pointerEvents = ''; cv.classList.add('hidden'); };
  ov.style.pointerEvents = 'none'; if(cv.animate) cv.animate([{ opacity:1 }, { opacity:1, offset:.35 }, { opacity:0 }], { duration:520, easing:'ease-out' }); setTimeout(close, cv.animate ? 500 : 0);
  const gc = document.getElementById('gachaCanvas'); gc.getContext('2d').clearRect(0, 0, gc.width, gc.height);   // 獲得画面の後ろに、割れたはずの絵を残さない
  if(done) done();
}
function gachaFxBgmBack(){ if(actx && bgmGain){ const t = actx.currentTime; bgmGain.gain.cancelScheduledValues(t); bgmGain.gain.setValueAtTime(0, t); bgmGain.gain.linearRampToValueAtTime(audioSettings.bgm, t + 1.2); } }

/* ---------- 絵 ---------- */
let _gfxRays = null;
function gfxRays(){
  if(_gfxRays) return _gfxRays; const c = document.createElement('canvas'), S = 768; c.width = c.height = S; const g = c.getContext('2d'); g.translate(S/2, S/2);
  for(let i = 0; i < 44; i++){ const a = i/44*Math.PI*2 + gfxRnd(i)*.09, d = .020 + .062*gfxRnd(i + 50), L = S*.5*(.62 + .38*gfxRnd(i + 99)), gr = g.createRadialGradient(0, 0, S*.03, 0, 0, L), hue = i/44*720;
    gr.addColorStop(0, `hsla(${hue},100%,86%,.95)`); gr.addColorStop(.35, `hsla(${hue},100%,62%,.60)`); gr.addColorStop(1, `hsla(${hue},100%,50%,0)`);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - d)*L, Math.sin(a - d)*L); g.lineTo(Math.cos(a + d)*L, Math.sin(a + d)*L); g.fill(); }
  return _gfxRays = c;
}
function gfxGlow(g, x, y, r, c0, c1){ const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.fillRect(x - r, y - r, r*2, r*2); }
/* ---------- 確定の一幕(f=光ってからの秒数。区切りは GFX_F) ----------
   発注者の参考動画(2027-01-01)から取り出した仕組みだけを使う。絵・文字・音はすべて荒モンの物。
   ①読めないほどの大写しから引いて読ませる ②喜んだ直後に色と音を奪って完全に止める ③白黒から真っ赤へ振り切る
   ④言葉を1つ足して格上げする ⑤目の前へ3回ぶつける(誰かは分からない虹色の影) ⑥当たったら文字の材質が変わる ⑦最後まで動きを止めない
   強い明滅はしない: 大きく明るくなるのは 光・解放・着地 の3回だけで、間は1秒以上あける。 */
function gfxCv(w, h){ const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')]; }
// 金属の文字。輪郭を太い方から重ねて角を丸め、面に映り込みの帯を入れる。mode: gold / rain / gray / neon
function gfxMetal(list, mode, vertical){
  const S = 210, P = 90, [m, mg] = gfxCv(8, 8), JP = "'Hiragino Kaku Gothic StdN','Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',sans-serif";
  const gl = []; let x = P, y = P, W = 0; list.forEach(([str, en, k])=>{ const sz = S*(k || 1), font = en ? `italic 900 ${sz*1.16}px 'Russo One','Arial Black',sans-serif` : `900 ${sz}px ${JP}`; mg.font = font; for(const ch of (vertical ? [...str] : [str])){ const cw = mg.measureText(ch).width; gl.push([ch, font, vertical ? -cw/2 : x, vertical ? y + sz*.5 : P + S*.62, sz]); if(vertical){ y += sz*.98; W = Math.max(W, cw); } else x += cw + S*.06; } });
  const cw = vertical ? W + P*2 : x + P, chh = vertical ? y + P : S*1.24 + P*2, [c, g] = gfxCv(cw, chh); if(vertical) gl.forEach((q)=>{ q[2] += cw/2; });
  const each = (f)=> gl.forEach(([ch, font, px, py, sz])=>{ g.font = font; f(ch, px, py, sz); }); g.textBaseline = 'middle'; g.lineJoin = 'round';
  const C = { gold:{ glow:'rgba(255,196,40,1)', rim:'#ffe94a', deep:[34, 80, 16], edge:[[0, '#fff8c8'], [.3, '#e69a12'], [.5, '#6b3200'], [.56, '#fff0a0'], [1, '#c97a08']], face:[[0, '#ffffff'], [.14, '#fff0a0'], [.36, '#ffc01e'], [.49, '#b85e00'], [.52, '#5a2200'], [.56, '#ffb81c'], [.72, '#fff3a8'], [.88, '#ffb010'], [1, '#a04c00']], line:'#4a1a00' },
    gray:{ glow:'rgba(190,190,190,.7)', rim:'#d0d0d0', deep:[0, 0, 12], edge:[[0, '#eee'], [.3, '#8a8a8a'], [.5, '#2e2e2e'], [.56, '#e0e0e0'], [1, '#6a6a6a']], face:[[0, '#fff'], [.22, '#c8c8c8'], [.42, '#8c8c8c'], [.50, '#3a3a3a'], [.54, '#1c1c1c'], [.58, '#bdbdbd'], [.78, '#eee'], [1, '#555']], line:'#111' },
    neon:{ glow:'rgba(255,214,40,1)', rim:'#ffe23c', deep:[268, 80, 12], edge:[[0, '#7c4dff'], [.5, '#1c0a5e'], [1, '#5a2be0']], face:[[0, '#fff6b8'], [.45, '#ffb020'], [.52, '#a02800'], [.58, '#ffd24a'], [1, '#ff7a1a']], line:'#1c0636' } }[mode === 'rain' ? 'gold' : mode];
  const lin = (st, y0, y1)=>{ const q = g.createLinearGradient(0, y0, 0, y1); st.forEach(([p, k])=> q.addColorStop(p, k)); return q; };
  g.shadowColor = C.glow; g.shadowBlur = 46; g.strokeStyle = C.rim; each((ch, px, py, sz)=>{ g.lineWidth = sz*.24; g.strokeText(ch, px, py); }); g.shadowBlur = 0; each((ch, px, py, sz)=>{ g.strokeStyle = mode === 'gray' ? '#111' : '#3a0a00'; g.lineWidth = sz*.205; g.strokeText(ch, px, py); });      // 外側の光る縁と、その内側の暗い溝
  for(let i = 12; i > 0; i--){ g.strokeStyle = g.fillStyle = `hsl(${C.deep[0]},${C.deep[1]}%,${C.deep[2] + (12 - i)*1.4}%)`; each((ch, px, py, sz)=>{ g.lineWidth = sz*.17; g.strokeText(ch, px + i*sz*.005, py + i*sz*.011); }); }   // 厚み
  [[.180, 0, 1], [.135, 1, 0], [.095, 0, 1], [.050, 1, 0]].forEach(([lw, up])=> each((ch, px, py, sz)=>{ const t = py - sz*.62, d = py + sz*.62; g.strokeStyle = up ? lin(C.edge, d, t) : lin(C.edge, t, d); g.lineWidth = sz*lw; g.strokeText(ch, px, py); }));   // 角の丸み(明暗を交互に)
  each((ch, px, py, sz)=>{ g.strokeStyle = C.line; g.lineWidth = sz*.036; g.strokeText(ch, px, py); });                                 // 面の縁を細い暗い線で締める(太字の無い端末では縁取りが中まで塗られるので、面より先に描く)
  each((ch, px, py, sz)=>{ g.fillStyle = lin(C.face, py - sz*.52, py + sz*.52); g.fillText(ch, px, py); });
  // 映り込み: うねる明るい帯を、文字の面の上だけに
  const [rc, q0] = gfxCv(cw, chh); for(let i = 0; i < 11; i++){ const bx = cw*(i + gfxRnd(i))/11, bw = S*(.04 + .10*gfxRnd(i + 20)); q0.fillStyle = i%3 ? 'rgba(255,255,255,.34)' : 'rgba(40,10,0,.34)'; q0.beginPath(); q0.moveTo(bx, 0); q0.bezierCurveTo(bx + S*.7, chh*.3, bx - S*.7, chh*.6, bx + S*.3, chh); q0.lineTo(bx + S*.3 + bw, chh); q0.bezierCurveTo(bx - S*.7 + bw*2.4, chh*.6, bx + S*.7 + bw*2.2, chh*.3, bx + bw, 0); q0.fill(); }
  const [fc, q1] = gfxCv(cw, chh); q1.textBaseline = 'middle'; gl.forEach(([ch, font, px, py])=>{ q1.font = font; q1.fillText(ch, px, py); }); q0.globalCompositeOperation = 'destination-in'; q0.drawImage(fc, 0, 0); g.drawImage(rc, 0, 0);
  if(mode === 'rain'){ const q = g.createLinearGradient(0, 0, cw, chh*.5); for(let i = 0; i <= 12; i++) q.addColorStop(i/12, `hsl(${i*60%360},100%,58%)`); g.globalCompositeOperation = 'color'; g.fillStyle = q; each((ch, px, py, sz)=>{ g.fillText(ch, px, py); g.strokeStyle = q; g.lineWidth = sz*.13; g.strokeText(ch, px, py); }); }
  return c;
}
// 真っ赤な炎の流れ / 虹・青紫の光条。1枚焼いて、大きさと角度を変えて重ねる
function gfxStreaks(hues, n, seed, lw){
  const S = 900, [c, g] = gfxCv(S, S); g.translate(S/2, S/2); g.globalCompositeOperation = 'lighter';
  for(let i = 0; i < n; i++){ const a = gfxRnd(i + seed)*6.283, r0 = S*(.02 + .20*gfxRnd(i + seed + 9)), r1 = r0 + S*(.10 + .34*gfxRnd(i + seed + 31)), h = hues[i%hues.length], q = g.createLinearGradient(Math.cos(a)*r0, Math.sin(a)*r0, Math.cos(a)*r1, Math.sin(a)*r1), w = S*lw*(.3 + gfxRnd(i + seed + 5));
    q.addColorStop(0, `hsla(${h},100%,60%,0)`); q.addColorStop(.6, `hsla(${h},100%,${52 + 22*gfxRnd(i + 3)}%,.55)`); q.addColorStop(1, `hsla(${h},100%,60%,0)`); g.fillStyle = q; const px = Math.cos(a + 1.571), py = Math.sin(a + 1.571);
    g.beginPath(); g.moveTo(Math.cos(a)*r0, Math.sin(a)*r0); g.lineTo(Math.cos(a)*r1 + px*w, Math.sin(a)*r1 + py*w); g.lineTo(Math.cos(a)*r1 - px*w, Math.sin(a)*r1 - py*w); g.fill(); }
  return c;
}
// 当たったモンスターの影を虹色の金属にする(獲得画面まで「誰か」は伏せる)
function gfxCrest(id, shot){
  const s = id && SSR_SKINS[id], im = shot || s && [ssrSkinImages[s.playerImg], ssrSkinImages[s.iconImg]].find((x)=> x && x.complete !== false && (x.naturalWidth || x.width)), R = 460, [m, a] = gfxCv(R, R);
  if(im){ const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(R*.80/iw, R*.80/ih); a.drawImage(im, R/2 - iw*k/2, R/2 - ih*k/2, iw*k, ih*k); }
  else { a.translate(R/2, R/2); a.beginPath(); for(let i = 0; i < 16; i++){ const r = i%2 ? R*.20 : R*.40; a.lineTo(Math.cos(i*Math.PI/8 - 1.571)*r, Math.sin(i*Math.PI/8 - 1.571)*r); } a.fill(); a.setTransform(1, 0, 0, 1, 0, 0); }
  const tint = (fill, src)=>{ const [c, g] = gfxCv(R, R); g.drawImage(src || m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = fill(g); g.fillRect(0, 0, R, R); return c; }, rb = (g)=>{ const q = g.createLinearGradient(0, R*.2, R, R*.7); for(let i = 0; i <= 10; i++) q.addColorStop(i/10, `hsl(${(i*48 + 110)%360},100%,56%)`); return q; };
  const wh = tint(()=> '#fff6d0'), dk = tint(()=> '#1a0420'), rn = tint(rb), [c, g] = gfxCv(R, R), ring = (src, r)=>{ for(let i = 0; i < 20; i++) g.drawImage(src, Math.cos(i*.3142)*r, Math.sin(i*.3142)*r); };
  ring(tint(()=> '#ffd23c'), 15); ring(dk, 11); ring(wh, 6); ring(dk, 3); g.drawImage(rn, 0, 0);
  if(im){ g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .34; g.drawImage(rnGray(m, R), 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }   // 元の絵の陰影をうっすら残し、金属の凹凸に見せる
  return c;
}
function rnGray(m, R){ const [c, g] = gfxCv(R, R); g.fillStyle = '#808080'; g.fillRect(0, 0, R, R); g.globalCompositeOperation = 'luminosity'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); return c; }
let _gfxArt = null;
// 重い絵は引いた瞬間に1枚ずつ焼いておく(光の最中に焼くと引っかかる)
function gfxArtWarm(skinId){
  const T = [['SSR', true], ['確定', false]], k = _gfxArt && _gfxArt.key === 'v' ? _gfxArt : (_gfxArt = { key:'v' }), jobs = [()=> k.gold || (k.gold = gfxMetal(T, 'gold')), ()=> k.rain || (k.rain = gfxMetal(T, 'rain')), ()=> k.gray || (k.gray = gfxMetal(T, 'gray')), ()=> k.colA || (k.colA = gfxMetal([['超大当たり', false]], 'neon', true)), ()=> k.colB || (k.colB = gfxMetal([['荒野に降臨', false]], 'neon', true)),
    ()=> k.fire || (k.fire = gfxStreaks([44, 18, 6, 2, 12, 0], 150, 1, .009)), ()=> k.zap || (k.zap = gfxStreaks([275, 205, 300, 190, 30], 130, 400, .006)), ()=>{ k.crest = gfxCrest(skinId); }]; k.jobs = jobs;
  jobs.forEach((j, i)=> setTimeout(()=>{ if(k.jobs === jobs && !j.ok){ j.ok = true; j(); } }, 60 + i*90));
  // 影は獲得画面と同じ立体の姿から作る。体を読み込み終わるまで少しずつ試し、間に合わなければ絵のまま
  let n = 0; const shot = ()=>{ if(k.id !== skinId || n++ > 14) return; const u = skinId && typeof lobbyStage3D !== 'undefined' && lobbyStage3D ? lobbyStage3D.snap(skinMeta(skinId).element, skinId, 420, 420, MON_SHOT_YAW) : false; if(u === 'loading') return setTimeout(shot, 180); if(!u) return; const im = new Image(); im.onload = ()=>{ if(k.id === skinId){ k.crest = gfxCrest(skinId, im); jobs[jobs.length - 1].ok = true; } }; im.src = u; };
  k.id = skinId; if(skinId) setTimeout(shot, 500); return k;
}
function gfxArt(){ const k = _gfxArt || gfxArtWarm(); if(k.jobs){ k.jobs.forEach((j)=>{ if(!j.ok){ j.ok = true; j(); } }); k.jobs = null; } return k; }
function gfxSprite(g, im, x, y, s, r){ g.save(); g.translate(x, y); if(r) g.rotate(r); g.drawImage(im, -im.width*s/2, -im.height*s/2, im.width*s, im.height*s); g.restore(); }
// 奥から手前へ流れ続ける光条(3枚を時間差で拡大)
function gfxFlow(g, im, cx, cy, D, f, sp, a){ for(let i = 0; i < 3; i++){ const p = (f*sp + i/3)%1, s = D*(.45 + 2.1*p*p)/im.width; g.globalAlpha = a*Math.sin(p*Math.PI); gfxSprite(g, im, cx, cy, s, i*2.1 + f*.12); } g.globalAlpha = 1; }
// 手前へ飛んでくる金貨と破片
function gfxFly(g, w, h, f, n, seed){
  for(let i = 0; i < n; i++){ const life = .75 + .8*gfxRnd(i + seed), p = ((f + 9*gfxRnd(i + seed + 40))%life)/life, a = gfxRnd(i + seed + 80)*6.283, e = Math.pow(p, 2.2), x = w/2 + Math.cos(a)*e*w*.85, y = h/2 + Math.sin(a)*e*h*1.0, r = h*(.010 + .095*e*(.5 + gfxRnd(i + 3))), fl = Math.cos(f*(7 + 9*gfxRnd(i)) + i);
    g.save(); g.globalAlpha = Math.min(1, p*6); g.translate(x, y); g.rotate(a + f*3*(gfxRnd(i) - .5)); g.scale(1, Math.max(.12, Math.abs(fl)));
    if(i%3){ g.fillStyle = '#8a4a00'; g.beginPath(); g.arc(0, r*.12, r, 0, 7); g.fill(); g.fillStyle = fl > 0 ? '#ffd640' : '#f0a010'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = '#fff6b0'; g.lineWidth = r*.16; g.beginPath(); g.arc(0, 0, r*.70, 0, 7); g.stroke(); }
    else { g.fillStyle = `hsl(${i*47%360},100%,${fl > 0 ? 72 : 52}%)`; g.fillRect(-r*.9, -r*.45, r*1.8, r*.9); } g.restore(); }
  g.globalAlpha = 1;
}
// 稲妻(縦の柱にまとわりつく)
function gfxBolt(g, x, y0, y1, h, seed){ for(const [lw, c] of [[.020, 'rgba(60,140,255,.55)'], [.006, 'rgba(225,250,255,.95)']]){ g.strokeStyle = c; g.lineWidth = h*lw; g.beginPath(); for(let i = 0; i <= 9; i++){ const y = y0 + (y1 - y0)*i/9, dx = (gfxRnd(seed*13 + i) - .5)*h*.17; i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y); } g.stroke(); } }
function gfxFinale(g, w, h, f){
  const A = gfxArt(), F = GFX_F, D = Math.hypot(w, h), cx = w/2, cy = h/2, TS = Math.min(w*.86/A.gold.width, h*.62/A.gold.height), out3 = (k)=> 1 - Math.pow(1 - k, 3);
  g.globalAlpha = 1; g.fillStyle = '#04020a'; g.fillRect(0, 0, w, h);
  const spark = (b, n, sp, pal)=>{ const lt = f - b; if(lt < 0 || lt > 1.7) return; g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; for(let i = 0; i < n; i++){ const k = lt/(.7 + 1*gfxRnd(i + 7)); if(k >= 1) continue; const a = gfxRnd(i + b*9)*6.283, v = D*sp*(.25 + .6*gfxRnd(i + 33)), e = (x)=> 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 2.8), r1 = v*e(k), r0 = v*e(k - .06), fall = h*.2*k*k; g.globalAlpha = (1 - k)*(.6 + .4*Math.sin(lt*26 + i)); g.strokeStyle = pal(i); g.lineWidth = h*(.004 + .011*gfxRnd(i + 70))*(1 - k*.5); g.beginPath(); g.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0*.8 + fall); g.lineTo(cx + Math.cos(a)*r1, cy + Math.sin(a)*r1*.8 + fall); g.stroke(); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const gold = (i)=> i%4 ? '#ffdc7a' : `hsl(${[280, 200, 320][i%3]},100%,76%)`, ring = (b, c)=>{ const k = gfxSeg(f, b, b + .6); if(k <= 0 || k >= 1) return; g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - k)*.9; g.lineWidth = h*.07*(1 - k) + 1; g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, D*.62*out3(k), 0, 7); g.stroke(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  if(f < F.go){
    // 大写し → 引いて文字になる → (F.stop で)色が抜け、斜めにずれたまま完全に止まる
    const halt = f >= F.stop, t = halt ? F.stop - .02 : f, pk = gfxSeg(t, F.pull, F.stamp), hit = t - F.stamp, jo = hit > 0 ? Math.exp(-hit*10) : 0, z = TS*(t < F.pull ? 6.2 - .5*t : pk < 1 ? 6*Math.pow(1/6, Math.pow(pk, .62)) : 1 + .05*jo*Math.cos(hit*44) + .05*hit), ox = A.gold.width*.10*(z - TS)*(1 - pk*.2), oy = -A.gold.height*.02*(z - TS);
    const scene = (im)=>{ if(t > F.pull){ g.globalCompositeOperation = 'lighter'; gfxFlow(g, A.zap, cx, cy, D, t, .9, 1); gfxGlow(g, cx, cy, h*.9, `rgba(${hit > 0 ? '170,70,255' : '90,60,200'},${.30 + .6*jo})`, 'rgba(60,10,120,0)'); g.globalCompositeOperation = 'source-over'; } else { g.globalCompositeOperation = 'lighter'; gfxGlow(g, cx, cy*.8, h*1.1, 'rgba(255,170,40,.30)', 'rgba(90,20,0,0)'); g.globalCompositeOperation = 'source-over'; }
      gfxSprite(g, im, cx + ox + Math.sin(t*120)*jo*h*.02, cy + oy + Math.cos(t*101)*jo*h*.025, z, -.012); };
    if(!halt){ scene(A.gold); spark(0, 40, .8, gold); spark(F.stamp, 110, .95, gold); ring(F.stamp, '#d9b0ff'); if(hit > 0){ g.globalCompositeOperation = 'lighter'; gfxGlow(g, cx, cy, h*.75, `rgba(255,255,255,${.95*Math.exp(-hit*7)})`, 'rgba(200,90,255,0)'); g.globalCompositeOperation = 'source-over'; }
      // 文字の上を光が1度だけ走る
      const s = gfxSeg(hit, .2, .6); if(s > 0 && s < 1){ g.globalCompositeOperation = 'lighter'; gfxGlow(g, w*(.1 + .8*s), cy - h*.08, h*.20*Math.sin(s*3.14), 'rgba(255,250,210,.95)', 'rgba(255,190,60,0)'); g.globalCompositeOperation = 'source-over'; } }
    else { const off = h*.045; g.save(); g.translate(cx, cy); g.rotate(.035); g.scale(1.05, 1.05); g.translate(-cx, -cy);
      [[-1, 1], [1, -1]].forEach(([sd, mv])=>{ g.save(); g.beginPath(); const x0 = cx + h*.14, x1 = cx - h*.10; if(sd < 0){ g.moveTo(-w, -h); g.lineTo(x0 + h*.2, -h); g.lineTo(x0, 0); g.lineTo(x1, h); g.lineTo(x1 - h*.2, h*2); g.lineTo(-w, h*2); } else { g.moveTo(w*2, -h); g.lineTo(x0 + h*.2, -h); g.lineTo(x0, 0); g.lineTo(x1, h); g.lineTo(x1 - h*.2, h*2); g.lineTo(w*2, h*2); } g.closePath(); g.clip(); g.translate(mv*off*.3, -mv*off); scene(A.gray); g.restore(); });
      g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = h*.004; g.beginPath(); g.moveTo(cx + h*.14, 0); g.lineTo(cx - h*.10, h); g.stroke(); g.restore();
      g.globalCompositeOperation = 'saturation'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(0, 0, w, h); }
  } else {
    // 解放: 白黒から一気に真っ赤へ。以後は最後まで止まらない
    const u = f - F.go, L = f - F.land, jo = L > 0 ? Math.exp(-L*7) : 0, n = F.hits.filter((x)=> f >= x).length, lh = n ? f - F.hits[n - 1] : 9, kick = Math.exp(-lh*12)*(L < 0 ? 1 : 0) + jo;
    g.save(); g.translate(Math.sin(f*131)*kick*h*.03, Math.cos(f*117)*kick*h*.035);
    const bg = g.createRadialGradient(cx, cy, 0, cx, cy, D*.62); [[0, '#ff8a10'], [.10, '#f03a06'], [.36, '#b80602'], [1, '#3c0004']].forEach(([p, c])=> bg.addColorStop(p, c)); g.fillStyle = bg; g.fillRect(-w*.1, -h*.1, w*1.2, h*1.2);
    g.globalCompositeOperation = 'lighter'; gfxFlow(g, A.fire, cx, cy, D*1.1, f, 1.5, .80); if(L > 0) gfxFlow(g, gfxRays(), cx, cy, D*1.2, f, .5, .30); gfxGlow(g, cx, cy, h*(.20 + .03*Math.sin(f*40)), 'rgba(255,240,90,.95)', 'rgba(255,150,20,0)'); g.globalCompositeOperation = 'source-over';
    // 柱の言葉。左右が逆向きに流れ、電気が走る
    const c1 = F.hits[0], ck = gfxSeg(u, .08, .26)*(1 - gfxSeg(f, c1 - .10, c1)); if(ck > 0){ [[A.colA, .17, 1], [A.colB, .83, -1]].forEach(([im, px, d], i)=>{ const s = h*1.75/im.height, go = (f - F.go - .5)*h*.55*d, x = w*px + (i ? 1 : -1)*(1 - ck)*w*.35; gfxSprite(g, im, x, cy + go, s, d*.02); g.globalCompositeOperation = 'lighter'; gfxBolt(g, x, -h*.1, h*1.1, h, Math.floor(f*14) + i*50); const by = ((f*1.9 + i*.5)%1.2 - .1)*h; gfxGlow(g, x, d > 0 ? by : h - by, h*.20, 'rgba(190,240,255,.95)', 'rgba(40,120,255,0)'); g.globalCompositeOperation = 'source-over'; });
      gfxSprite(g, A.gold, cx, cy, TS*.74*(1 + .06*Math.sin(f*22)), 0); }
    // 影が目の前へ3回。ぶつかるたびに近い → 引く
    if(n && L < .02 || (f > c1 - .12 && !n)){ const ap = n ? 0 : 1 - gfxSeg(f, c1 - .12, c1), s0 = [1.9, 2.5, 3.3][Math.max(0, n - 1)], pull = n ? out3(gfxSeg(lh, .09, .26)) : 0, s = h/A.crest.height*(n ? s0*(1 - .68*pull) + lh*.3 : s0*(.15 + .85*(1 - ap))), dr = gfxSeg(f, F.land - .16, F.land);
      gfxSprite(g, A.crest, cx, cy - h*.30*dr + (1 - pull)*h*.35*(n ? 1 : 0), s*(1 - .45*dr), (n%2 ? -.10 : .10)*(1 - pull)); ring(F.hits[Math.max(0, n - 1)], '#ffe39a'); }
    if(L >= 0){ // 着地: 影が文字へ当たり、金が虹へ変わる。金貨と破片が手前へ飛び続ける
      const big = TS*(1 + .16*jo + .035*Math.sin(f*17)), cs = h*.66/A.crest.height*(1 + .25*jo + .02*Math.sin(f*17 + 1)); gfxFly(g, w, h, f, 34, 1); ring(F.land, '#fff3c0'); ring(F.land + .5, '#ffb0f0'); ring(F.land + 1, '#a0f0ff');
      gfxGlow(g, cx, h*.30, h*.42, 'rgba(50,0,40,.75)', 'rgba(50,0,40,0)'); gfxSprite(g, A.crest, cx, h*.29 - h*.05*jo, cs, Math.sin(f*9)*.02); gfxSprite(g, A.gold, cx, h*.68 + jo*h*.06, big*.98, 0); const rb = (.5 + .5*Math.sin(f*13))*.35 + .65; g.globalAlpha = gfxSeg(L, 0, .22)*rb; gfxSprite(g, A.rain, cx, h*.68 + jo*h*.06, big*.98, 0); g.globalAlpha = 1; gfxFly(g, w, h, f*1.15, 22, 300); spark(F.land, 120, 1.05, (i)=> i%2 ? '#ffe680' : `hsl(${i*37%360},100%,72%)`); }
    g.restore();
    // 解放の一瞬だけ紫の渦
    const v = 1 - gfxSeg(u, 0, .20); if(v > 0){ g.globalCompositeOperation = 'source-over'; g.globalAlpha = v; g.fillStyle = '#1a0430'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; gfxFlow(g, A.zap, cx, cy, D*1.3, f*3, 1, 1); gfxGlow(g, cx, cy, h*(.3 + 1.2*(1 - v)), 'rgba(255,230,255,.95)', 'rgba(170,40,255,0)'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  const wh = Math.max(.9*Math.exp(-f*7), f >= F.land ? .62*Math.exp(-(f - F.land)*9) : 0, gfxSeg(f, GFX_T.fin - .16, GFX_T.fin)*.85); if(wh > .01){ g.fillStyle = `rgba(255,252,240,${wh})`; g.fillRect(0, 0, w, h); }
}
// 画面の破片(中心から放射状に割る)
function gfxCells(w, h){
  const N = 15, RG = [0, .10, .24, .44, .74, 1.15], D = Math.hypot(w, h)*.62, P = RG.map((r, i)=> Array.from({ length:N }, (_, k)=>{ const a = (k + (gfxRnd(k + i*31) - .5)*.72 + i*.35)/N*6.283, q = r*D*(1 + (gfxRnd(k*3 + i*7) - .5)*.34); return [w/2 + Math.cos(a)*q, h/2 + Math.sin(a)*q]; })), out = [];
  for(let i = 0; i < RG.length - 1; i++) for(let k = 0; k < N; k++){ const a = P[i][k], b = P[i][(k + 1)%N], c = P[i+1][(k + 1)%N], d = P[i+1][k]; if(i) out.push([i, a, b, c]); out.push([i, a, c, d]); }
  return { P, N, tris:out.map(([i, a, b, c], n)=>({ ring:i, p:[a, b, c], cx:(a[0] + b[0] + c[0])/3, cy:(a[1] + b[1] + c[1])/3, n })) };
}
function gfxDraw(g, w, h, kind, t, S){
  const T = GFX_T[kind], fin = t - T.end, snap = S.snap;
  if(kind === 'freeze' && t < T.still) return;                     // 何も描かない=下の画面が、止まったまま見えている
  if(kind === 'freeze' && fin < 0){
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const k = gfxSeg(t, T.still, T.still + T.off), a = gfxSeg(k, 0, .45), b = gfxSeg(k, .45, 1);
    if(k < 1){ const sy = Math.max(.006, Math.pow(1 - a, 3)), sx = Math.pow(1 - b, 2); g.save(); g.translate(w/2, h/2); g.scale(sx, sy); g.drawImage(snap, -w/2, -h/2, w, h); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(220,240,255,${.25 + .75*a})`; g.fillRect(-w/2, -h/2, w, h); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; gfxGlow(g, w/2, h/2, h*.30*a*(1 - b*b), 'rgba(255,255,255,.9)', 'rgba(120,180,255,0)'); g.restore(); }
    const ht = t - T.heart; if(ht > 0){ const p = Math.exp(-ht*7) + (ht > .17 ? .7*Math.exp(-(ht - .17)*7) : 0); g.globalCompositeOperation = 'lighter'; gfxGlow(g, w/2, h/2, h*(.35 + .25*p), `rgba(255,90,40,${.75*Math.min(1, p)})`, 'rgba(160,0,40,0)'); g.globalCompositeOperation = 'source-over'; }
    return; }
  if(kind === 'crash' && t < T.burst + 1.1){
    if(!S.cells) S.cells = gfxCells(w, h);
    if(t >= T.burst) gfxFinale(g, w, h, Math.max(0, fin)); else { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
    if(t < T.hits[0]){ gfxGlitch(g, w, h, t, t/T.hits[0], S); return; }
    if(t < T.burst){ let n = 0, last = 0; T.hits.forEach((x)=>{ if(t >= x){ n++; last = x; } }); const jo = Math.exp(-(t - last)*16), z = 1 + .012*n + .05*jo;
      g.save(); g.translate(w/2 + Math.sin(t*140)*jo*h*.03, h/2 + Math.cos(t*120)*jo*h*.03); g.scale(z, z); g.translate(-w/2, -h/2); g.drawImage(snap, 0, 0, w, h); gfxCracks(g, w, h, n, S.cells, t - last); g.restore();
      const pre = gfxSeg(t, T.burst - .22, T.burst); if(pre > 0){ g.globalCompositeOperation = 'lighter'; gfxGlow(g, w/2, h/2, h*.8*pre, `rgba(255,255,255,${.9*pre})`, 'rgba(255,190,90,0)'); g.globalCompositeOperation = 'source-over'; } return; }
    const u = t - T.burst; S.cells.tris.forEach((c)=>{ const r1 = gfxRnd(c.n), r2 = gfxRnd(c.n + 200), dl = c.ring*.035, v = Math.max(0, u - dl), k = v/1.0; if(k >= 1) return; const dx = c.cx - w/2, dy = c.cy - h/2, e = 1 - Math.pow(1 - k, 2), m = 1 + e*(1.3 + 1.8*r1), sc = 1 + e*(.7 + 1.9*r2), flip = Math.cos(v*(3 + 7*r1)), x = w/2 + dx*m, y = h/2 + dy*m + h*.55*k*k;
      g.save(); g.globalAlpha = Math.min(1, (1 - k)*1.8); g.translate(x, y); g.rotate((r2 - .5)*v*6); g.scale(sc*(Math.abs(flip) < .08 ? .08 : flip), sc); g.translate(-c.cx, -c.cy); g.beginPath(); c.p.forEach((p, i)=> i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.save(); g.clip(); g.drawImage(snap, 0, 0, w, h); g.fillStyle = `rgba(190,220,255,${.10 + .35*Math.max(0, 1 - Math.abs(Math.abs(flip) - .6)*3)})`; g.fillRect(0, 0, w, h); g.restore(); g.strokeStyle = 'rgba(235,248,255,.85)'; g.lineWidth = 1.2/sc; g.stroke(); g.restore(); });
    return; }
  if(fin < 0){ g.fillStyle = '#000'; g.fillRect(0, 0, w, h); return; }
  gfxFinale(g, w, h, fin);
}
// 画面の乱れ: 横の帯がずれ、色がにじみ、点の塊が出る。明るさは変えない(点滅させない)
function gfxGlitch(g, w, h, t, p, S){
  if(!S.tint) S.tint = ['#ff2050', '#20e0ff'].map((c)=>{ const k = document.createElement('canvas'); k.width = S.snap.width; k.height = S.snap.height; const x = k.getContext('2d'); x.drawImage(S.snap, 0, 0); x.globalCompositeOperation = 'multiply'; x.fillStyle = c; x.fillRect(0, 0, k.width, k.height); return k; });
  const st = Math.floor(t*9), quiet = gfxRnd(st + 3) < .22 && p > .12, a = quiet ? .1 : .35 + .65*p, off = w*.022*a*(gfxRnd(st) < .5 ? -1 : 1), SW = S.snap.width, SH = S.snap.height;
  g.globalCompositeOperation = 'lighter'; g.drawImage(S.tint[0], off, 0, w, h); g.drawImage(S.tint[1], -off, 0, w, h); g.globalCompositeOperation = 'source-over';
  for(let i = 0, n = quiet ? 1 : 4 + Math.floor(12*p); i < n; i++){ const s = st*31 + i, y = gfxRnd(s)*h, bh = h*(.012 + .10*gfxRnd(s + 9)*gfxRnd(s + 4)), dx = (gfxRnd(s + 17) - .5)*w*.34*a; g.drawImage(i%3 ? S.snap : S.tint[i%2], 0, y/h*SH, SW, Math.max(1, bh/h*SH), dx, y, w, bh); }
  for(let i = 0, n = Math.floor(26*p*a); i < n; i++){ const s = st*57 + i*3, b = h*.022; g.fillStyle = `hsla(${[190, 320, 48, 130][i%4]},95%,${35 + 35*gfxRnd(s + 1)}%,.8)`; g.fillRect(Math.floor(gfxRnd(s)*w/b)*b, Math.floor(gfxRnd(s + 2)*h/b)*b, b*(1 + Math.floor(5*gfxRnd(s + 5))), b); }
  g.fillStyle = 'rgba(0,0,0,.20)'; for(let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
}
function gfxCracks(g, w, h, n, C, lt){
  const lim = n + 1, glow = Math.exp(-lt*7); g.lineJoin = 'bevel';
  const path = (i)=>{ g.beginPath(); for(let k = 0; k < C.N; k++){ if(i === lim && gfxRnd(k + n*11) < .45) continue; const a = C.P[i - 1][k], b = C.P[i][k]; g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); if(gfxRnd(k*5 + i) > .42){ const c = C.P[i][(k + 1)%C.N]; g.moveTo(b[0], b[1]); g.lineTo(c[0], c[1]); } } };
  for(let i = 1; i <= Math.min(lim, C.P.length - 1); i++){ path(i); g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = h*.011; g.stroke(); path(i); g.strokeStyle = `rgba(255,${225 + 20*glow|0},${170 + 70*glow|0},.95)`; g.lineWidth = h*(.0035 + .006*glow); g.stroke(); }
  g.globalCompositeOperation = 'lighter'; gfxGlow(g, w/2, h/2, h*(.12*n + .25*glow), `rgba(255,236,190,${.35 + .5*glow})`, 'rgba(255,170,60,0)'); g.globalCompositeOperation = 'source-over';
}
