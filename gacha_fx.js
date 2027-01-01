/* ガチャの「止まる・壊れる・鳴る」演出と音(担当: この1ファイル)。
   【約束】ここの強い演出(フリーズ / クラッシュ / 一発告知)は、SSRが本当に出ているときだけ流す。
   外れを当たりに見せる使い方をしない。強い光は1秒3回まで。本物の故障と間違えて閉じられないよう、止める時間は短くする。
   絵は gfxDraw(t) が時刻だけから描く(同じ時刻なら同じ絵)。音は始まる前にまとめて予約し、止める瞬間は出口の音量を0にする。 */
const GACHA_FX = { on:false };                                     // false の間は従来の演出のまま(発注者の確認待ち)
const GACHA_FX_RATE = { freeze:40, crash:35, flash:5, none:20 };   // SSRが出たときに、どれを流すか(%)
const GFX_T = {
  stop:1.30,                                                       // 回し始めてから止まるまで(秒。色が虹になる前)
  freeze:{ still:1.50, off:0.30, heart:2.30, end:2.85 },           // 静止 → 画面が消える → 鼓動 → 確定
  crash:{ hits:[1.00, 1.36, 1.72], burst:2.10, end:2.18 },         // 乱れる → 3回ひびが入る → 割れる → 確定
  flash:{ end:0.10 },
  fin:2.20, stamp:0.34,                                            // 確定の光の長さ / 文字が当たる時刻
};
const gfxState = { kind:null, t0:0, snap:null, raf:0, done:null, out:null, tail:0 };
const gfxRnd = (i)=>{ const x = Math.sin(i*127.1 + 311.7)*43758.5453; return x - Math.floor(x); };
const gfxSeg = (t, a, b)=> Math.max(0, Math.min(1, (t - a)/(b - a)));

/* ---------- 音 ---------- */
// 演出1回ぶんの出口。短い山びこ付き。cut() で一瞬で無音にできる
function gfxBus(){
  const c = actx, inp = c.createGain(), out = c.createGain(), d = c.createDelay(0.5), fb = c.createGain(), wet = c.createGain();
  d.delayTime.value = 0.13; fb.gain.value = 0.34; wet.gain.value = 0.26;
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
/* 重ねる素材(audio/kit/。出どころと条件はその README)。高さや切り出しを変えて合成音の下に敷く。読めていなければ合成音だけで鳴る */
const GFX_KIT = {}; let gfxKitAsked = false;
function gfxKitLoad(){
  if(gfxKitAsked || !actx) return; gfxKitAsked = true;
  ['lever', 'riser', 'drum', 'slam', 'metal', 'thunder', 'burst', 'coins', 'shimmer', 'suck', 'drop', 'glass', 'impact', 'confetti', 'corrupt', 'glitch-clear', 'power-down'].forEach((n)=>
    fetch(`audio/kit/${n}.mp3`).then((r)=> r.arrayBuffer()).then((a)=> actx.decodeAudioData(a)).then((b)=>{ GFX_KIT[n] = b; }).catch(()=>{}));
}
function gfxKit(n, t, vol, rate, o){
  const b = GFX_KIT[n]; if(!b) return; const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; s.playbackRate.value = rate || 1; g.gain.setValueAtTime(vol, t); s.connect(g); g.connect(seGain);
  const d = o && o.dur; if(d){ g.gain.setValueAtTime(vol, t + d*.7); g.gain.linearRampToValueAtTime(0, t + d); s.start(t, (o && o.from) || 0); s.stop(t + d + .02); } else s.start(t, (o && o.from) || 0);
}
const GFX_SE = {
  lever(t){ gfxKit('lever', t, .9, .8); gfxKit('impact', t + .01, .35, 1.5, { dur:.4 }); seNoise(t, {dur:.05, vol:.55, filterType:'bandpass', filterFreq:1900}); seTone(t, {freq:210, freqEnd:62, dur:.16, type:'triangle', vol:.6}); seNoise(t + .07, {dur:.04, vol:.3, filterType:'bandpass', filterFreq:3200}); },
  // 回転: だんだん速く・高くなる刻み + 下から持ち上がる唸り + 色が上がるたびの和音
  spin(t, steps){
    GFX_SE.lever(t); gfxKit('riser', t + .2, .55, 1);
    for(let k = 0, x = .12; x < 2.34; k++){ const p = x/2.4, f = 420*Math.pow(2, p*2.1); seTone(t + x, {freq:f, freqEnd:f*1.12, dur:.045, type:'square', vol:.05 + .10*p, attack:.002}); seNoise(t + x, {dur:.018, vol:.05 + .08*p, filterType:'highpass', filterFreq:5200}); x += .19*Math.pow(1 - p, 1.5) + .036; }
    seTone(t + .1, {freq:58, freqEnd:232, dur:2.3, type:'sawtooth', vol:.10, attack:1.9}); seTone(t + .1, {freq:87.5, freqEnd:351, dur:2.3, type:'sawtooth', vol:.06, attack:1.9});
    seNoiseLfo(t, {dur:2.4, volStart:.01, volEnd:.20, filterType:'bandpass', filterFreq:300, filterEnd:5200, lfoFreq:9, lfoDepth:.3});
    const N = [523, 659, 784, 1047];
    for(let i = 1; i < steps; i++){ const x = t + i*2.4/(1.18*steps); [1, 1.25, 1.5].forEach((r)=> gfxBell(x, N[i]*r, .5 + .2*i, .10 + .03*i)); seNoise(x, {dur:.25, vol:.10 + .05*i, filterType:'highpass', filterFreq:4200}); }
    seTone(t + 2.4, {freq:150, freqEnd:40, dur:.5, type:'sine', vol:.7}); seNoise(t + 2.4, {dur:.5, vol:.28, filterType:'lowpass', filterFreq:5200, filterEnd:300}); gfxKit('drum', t + 2.4, .5, 1.25, { dur:1.2 });
  },
  // 玉が落ちるたびに音階を1つずつ上がる。良い物ほど長く明るい
  orb(t, i, rank){
    const S = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760], f = S[Math.min(9, i)];
    seTone(t, {freq:f*.5, freqEnd:f*.25, dur:.09, type:'triangle', vol:.26}); gfxBell(t, f, rank > 1 ? 1.1 : .32, rank > 2 ? .26 : rank > 1 ? .22 : .13);
    gfxKit('glass', t, .16 + .08*rank, .8 + i*.07, { dur:.25 });
    if(rank > 1){ gfxKit('shimmer', t, .5, 1.15); [1.5, 2, 3].forEach((r, k)=> gfxBell(t + .05*(k + 1), f*r, .8, .12)); seNoise(t, {dur:.5, vol:.13, filterType:'highpass', filterFreq:6500}); }
  },
  // 画面が消える
  off(t){ gfxKit('power-down', t, .5, 1.5, { dur:.6 }); seNoise(t, {dur:.05, vol:.5, filterType:'highpass', filterFreq:3000}); seTone(t, {freq:2600, freqEnd:46, dur:.26, type:'sawtooth', vol:.34}); seTone(t + .02, {freq:90, freqEnd:30, dur:.5, type:'sine', vol:.7}); },
  heart(t){ seTone(t, {freq:72, freqEnd:38, dur:.18, type:'sine', vol:.95}); seTone(t + .17, {freq:60, freqEnd:34, dur:.24, type:'sine', vol:.7}); },
  // 確定の音「キュイン」。下から突き上げて、高い金属音が震えながら残る
  kyuin(t){
    gfxKit('suck', t - .55, .7, 1.1); gfxKit('shimmer', t + .12, .8, 1.3); gfxKit('thunder', t + .11, .45, 1.3, { dur:1.1 });
    [1, 1.007, 1.5].forEach((r, i)=> seTone(t, {freq:620*r, freqEnd:3520*r, dur:.13, type:i === 2 ? 'square' : 'sawtooth', vol:i === 2 ? .10 : .22, attack:.02}));
    const p = t + .125; gfxBell(p, 1760, 1.9, .34, 17); gfxBell(p + .004, 2637, 1.6, .22, 17); gfxBell(p + .01, 3520, 1.1, .12, 23);
    [880, 1319, 1760].forEach((f)=> seTone(p, {freq:f, dur:.55, type:'sawtooth', vol:.07}));
    seTone(p, {freq:120, freqEnd:36, dur:.7, type:'sine', vol:.85}); seNoise(p, {dur:.9, vol:.16, filterType:'highpass', filterFreq:7000});
  },
  stamp(t){ gfxKit('drum', t, .95, 1); gfxKit('metal', t, .38, 1.12, { dur:1.4 }); gfxKit('coins', t + .18, .55, 1.1); gfxKit('confetti', t + .05, .5, 1); gfxKit('shimmer', t + .1, .6, 1); seTone(t, {freq:170, freqEnd:38, dur:.45, type:'sine', vol:.95}); seNoise(t, {dur:.16, vol:.55, filterType:'lowpass', filterFreq:3600, filterEnd:300}); [523, 659, 784, 1047].forEach((f)=>{ seTone(t, {freq:f, dur:.9, type:'sawtooth', vol:.085, attack:.006}); seTone(t, {freq:f*2.005, dur:.7, type:'square', vol:.03}); });
    for(let i = 0; i < 14; i++) gfxBell(t + .10 + i*.062, [1047, 1319, 1568, 2093, 2637, 3136, 4186][i%7]*(i > 6 ? 1.0 : .5), .35, .09); },
  // 確定の光から獲得の曲へ渡す駆け上がり(ここで音が細ると気持ちが切れる)
  lift(t, dur){ for(let i = 0, n = 15; i < n; i++){ const p = i/n, x = t + dur*p; seNoise(x, {dur:.07, vol:.10 + .28*p, filterType:'bandpass', filterFreq:1700 + 1600*p}); gfxBell(x, [523, 587, 659, 698, 784, 880, 988, 1047, 1175, 1319, 1397, 1568, 1760, 1976, 2093][i], .22, .07 + .10*p); }
    seTone(t, {freq:131, freqEnd:523, dur, type:'sawtooth', vol:.13, attack:dur*.8}); gfxKit('suck', t + dur - .84, .8, 1); },
  glitch(t, dur){
    gfxKit('corrupt', t, 1.3, 1, { dur }); gfxKit('glitch-clear', t + dur*.45, 1.3, .85); gfxKit('glitch-clear', t + .05, 1.1, 1.2);
    for(let i = 0, x = 0; x < dur; i++){ const r = gfxRnd(i + 5), d = .03 + .05*gfxRnd(i + 40); if(r > .22){ seTone(t + x, {freq:90 + 1500*r*r, dur:d, type:'square', vol:.30, attack:.001}); seNoise(t + x, {dur:d, vol:.45*r, filterType:'bandpass', filterFreq:600 + 5000*gfxRnd(i + 9)}); } x += d + .012; } },
  crack(t, n){ gfxKit('slam', t, .55 + .15*n, 1.35 - .12*n, { dur:.8 }); gfxKit('glass', t, .8, .62 - .06*n); seNoise(t, {dur:.07, vol:.75, filterType:'highpass', filterFreq:2200}); seTone(t, {freq:130 - n*14, freqEnd:36, dur:.34, type:'sine', vol:.95}); for(let i = 0; i < 4 + n*3; i++) seNoise(t + .03 + i*.022, {dur:.02, vol:.24, filterType:'bandpass', filterFreq:3000 + 4500*gfxRnd(i + n*17)}); },
  shatter(t){ gfxKit('burst', t, .9, .85); gfxKit('coins', t + .03, .75, 1.7); gfxKit('glass', t, .9, 1.5); gfxKit('glass', t + .06, .8, .95); seNoise(t, {dur:.9, vol:.62, filterType:'highpass', filterFreq:2600}); seTone(t, {freq:150, freqEnd:32, dur:.6, type:'sine', vol:.95}); for(let i = 0; i < 26; i++) gfxBell(t + .02 + .75*gfxRnd(i)*gfxRnd(i + 60), 2200 + 4200*gfxRnd(i + 90), .22, .07); },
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
  GFX_JACK.want = true; if(!actx || audioSettings.se <= .005 || GFX_JACK.src) return; if(!GFX_JACK.buf) return gfxJackpotBake();
  const s = actx.createBufferSource(); s.buffer = GFX_JACK.buf; s.loop = true; const g = actx.createGain(); g.gain.value = 1.55; s.connect(g); g.connect(seGain); s.start(); GFX_JACK.src = s;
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
  gfxKitLoad(); gfxJackpotBake(); const top = results.reduce((a, r)=> Math.max(a, RARITY_RANK[gachaEffRarity(r)] - RARITY_RANK.N), 0), bus = actx ? gfxBus() : null; gfxState.out = bus;
  gfxPlay(bus, (t)=> GFX_SE.spin(t, top + 1));
}
function gachaFxOrbs(orbs){ const bus = actx ? gfxBus() : null; gfxState.out = bus; gfxPlay(bus, (t)=> orbs.forEach((o, i)=> GFX_SE.orb(t + i*.15 + .30, orbs.length > 1 ? i : 5, RARITY_RANK[o.rarity] - RARITY_RANK.N))); }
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
  const bus = actx ? gfxBus() : null; gfxState.out = bus;
  gfxPlay(bus, (t)=>{
    if(kind === 'freeze'){ GFX_SE.off(t + T.still); GFX_SE.heart(t + T.heart); }
    if(kind === 'crash'){ GFX_SE.glitch(t, T.hits[0] - .06); T.hits.forEach((h, i)=> GFX_SE.crack(t + h, i)); GFX_SE.shatter(t + T.burst); }
    GFX_SE.kyuin(t + T.end - .12); GFX_SE.stamp(t + T.end + GFX_T.stamp); GFX_SE.lift(t + T.end + GFX_T.fin - .95, .95); });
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
// 確定の光: f=始まってからの秒数
function gfxFinale(g, w, h, f){
  const D = Math.hypot(w, h), cx = w/2, cy = h*.5, open = 1 - Math.pow(1 - gfxSeg(f, 0, .5), 3), hit = f - GFX_T.stamp, jolt = hit > 0 ? Math.exp(-hit*9)*h*.022 : 0;
  g.fillStyle = '#05030c'; g.fillRect(0, 0, w, h); g.save(); g.translate(Math.sin(f*97)*jolt, Math.cos(f*83)*jolt);
  g.globalCompositeOperation = 'lighter'; const R = gfxRays(), pulse = hit > 0 ? 1 + .12*Math.exp(-hit*6) : 1;
  [[.24, 1.5, .95], [-.17, 1.15, .75]].forEach(([v, k, a])=>{ g.save(); g.translate(cx, cy); g.rotate(f*v + 1); const s = D*k*open*pulse; g.globalAlpha = a; g.drawImage(R, -s/2, -s/2, s, s); g.restore(); });
  const hot = .55 + .45*Math.exp(-Math.max(0, f - .1)*2.2); g.globalAlpha = 1; gfxGlow(g, cx, cy, h*.95*open, `rgba(255,214,120,${.75*hot})`, 'rgba(255,120,30,0)'); gfxGlow(g, cx, cy, h*.42*open, `rgba(255,255,255,${hot})`, 'rgba(255,240,190,0)');
  // 横へ走る一筋
  const st = Math.exp(-f*3.2); if(st > .03){ g.save(); g.translate(cx, cy); g.scale(1, .018 + .03*st); gfxGlow(g, 0, 0, w*.75*(.4 + open), `rgba(255,255,255,${st})`, 'rgba(130,190,255,0)'); g.restore(); }
  // 輪
  [0, GFX_T.stamp].forEach((a, i)=>{ const k = gfxSeg(f, a, a + .55); if(k <= 0 || k >= 1) return; const r = D*.62*(1 - Math.pow(1 - k, 2.6)); g.globalAlpha = (1 - k)*.9; g.lineWidth = h*.055*(1 - k) + 1; g.strokeStyle = i ? '#ffe39a' : '#c9e6ff'; g.beginPath(); g.ellipse(cx, cy, r, r*.72, 0, 0, 7); g.stroke(); });
  // 飛び散る金の粒(尾を引く)
  g.lineCap = 'round'; for(let i = 0; i < 120; i++){ const b = i < 50 ? 0 : GFX_T.stamp, lt = f - b; if(lt < 0) continue; const life = .8 + 1.1*gfxRnd(i + 7), k = lt/life; if(k >= 1) continue; const a = gfxRnd(i)*6.283, sp = D*(.25 + .55*gfxRnd(i + 33)), e = (x)=> 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 2.8), r1 = sp*e(k), r0 = sp*e(k - .05), fall = h*.20*k*k;
    g.globalAlpha = (1 - k)*(.6 + .4*Math.sin(lt*26 + i)); g.strokeStyle = i%5 ? '#ffdc7a' : `hsl(${i*37%360},100%,76%)`; g.lineWidth = h*(.004 + .010*gfxRnd(i + 70))*(1 - k*.5); g.beginPath(); g.moveTo(cx + Math.cos(a)*r0, cy + Math.sin(a)*r0*.8 + fall); g.lineTo(cx + Math.cos(a)*r1, cy + Math.sin(a)*r1*.8 + fall); g.stroke(); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // 文字「SSR確定」: 大きく飛んできて当たる
  const k = gfxSeg(f, GFX_T.stamp - .17, GFX_T.stamp); if(k > 0){ const s = (1 + 2.6*Math.pow(1 - k, 2))*(1 + .035*Math.exp(-Math.max(0, hit)*7)*Math.cos(hit*40) + .05*Math.max(0, hit)), size = Math.min(h*.36, w*.155);
    g.globalAlpha = k*k; g.translate(cx, cy); g.scale(s, s); gfxTitle(g, size, hit, f); }
  g.restore(); g.globalAlpha = 1;
  const wh = Math.max(.92*Math.exp(-f*6.5), gfxSeg(f, GFX_T.fin - .16, GFX_T.fin)*.85); if(wh > .01){ g.fillStyle = `rgba(255,252,240,${wh})`; g.fillRect(0, 0, w, h); }
}
function gfxTitle(g, size, hit, f){
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; const A = 'SSR', B = '確定', fa = `italic 900 ${size*1.18}px 'Russo One','Arial Black',sans-serif`, fb = `900 ${size}px 'Hiragino Kaku Gothic StdN','Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',sans-serif`;
  g.font = fa; const wa = g.measureText(A).width; g.font = fb; const wb = g.measureText(B).width, x0 = -(wa + wb + size*.14)/2;
  [[A, fa, x0, size*.04, true], [B, fb, x0 + wa + size*.14, 0, false]].forEach(([s, font, x, y, rain])=>{ g.font = font;
    g.save(); g.shadowColor = rain ? 'rgba(190,120,255,.95)' : 'rgba(255,130,20,.95)'; g.shadowBlur = size*.35; g.strokeStyle = '#1a0630'; g.lineWidth = size*.20; g.strokeText(s, x, y); g.restore();
    for(let i = 7; i > 0; i--){ g.fillStyle = `hsl(${rain ? 275 : 22},${80}%,${12 + (7 - i)*3}%)`; g.fillText(s, x + i*size*.010, y + i*size*.013); }
    g.strokeStyle = '#fff6d8'; g.lineWidth = size*.085; g.strokeText(s, x, y);
    const gr = g.createLinearGradient(x, y - size*.5, x + (rain ? wa : 0), y + size*.5);
    if(rain) for(let i = 0; i <= 6; i++) gr.addColorStop(i/6, `hsl(${(i*58 + f*260)%360},100%,60%)`); else [[0, '#fffbe0'], [.38, '#ffd44a'], [.52, '#b85c00'], [.58, '#ffe27a'], [1, '#ff9d1c']].forEach(([p, c])=> gr.addColorStop(p, c));
    g.fillStyle = gr; g.fillText(s, x, y);
    // 文字の上を光が走る
    const sh = gfxSeg(hit, .25, .85); if(sh > 0 && sh < 1){ const p = x0 + (wa + wb)*(sh*1.5 - .25), l = g.createLinearGradient(p - size*.4, 0, p + size*.4, size*.25); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillText(s, x, y); } });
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
