/* =====================================================================
   試合の音(audio.js のあとに読む)
   - 環境音: 天気(data.js の WEATHERS)と土地(マップのテーマ)から決まる雨・風・鳥・虫・雷
   - 試合中の曲: 残り人数で楽器が増える合成の曲。マップごとに高さと主役の楽器が変わる
   - 効果音: 技の発射・命中・撃破・勝敗などを SE_DEFS へ上書きする(名前は今までと同じ)
   どれも Web Audio の合成で、音源ファイルは持たない。発音の道具(seTone / exTone など)は audio.js のもの。
===================================================================== */

/* ---- 効果音の出口: 重なっても割れないリミッターと、試合中だけかかる野外の響き ---- */
let seLimiter = null, seEchoSend = null;
function seOutput(){
  if(seLimiter) return seLimiter;
  seLimiter = actx.createDynamicsCompressor();
  seLimiter.threshold.value = -5; seLimiter.knee.value = 4; seLimiter.ratio.value = 14;
  seLimiter.attack.value = 0.002; seLimiter.release.value = 0.16;
  // 圧縮器は自動で音量を持ち上げるので、そのぶん下げて元の大きさに合わせる
  const trim = actx.createGain(); trim.gain.value = 0.74;
  seLimiter.connect(trim); trim.connect(actx.destination);
  // 野外の響き: だんだん暗くなる短い残響(1.1秒)
  const n = Math.floor(actx.sampleRate*1.1), ir = actx.createBuffer(1, n, actx.sampleRate), d = ir.getChannelData(0);
  let lp = 0;
  for(let i=0;i<n;i++){ const x = i/n; lp += (Math.random()*2 - 1 - lp)*(0.55 - 0.45*x); d[i] = i < n*0.02 ? 0 : lp*Math.pow(1 - x, 3.2); }
  const conv = actx.createConvolver(); conv.buffer = ir;
  seEchoSend = actx.createGain(); seEchoSend.gain.value = 0;
  seGain.connect(seEchoSend); seEchoSend.connect(conv); conv.connect(seLimiter);
  return seLimiter;
}
const SE_ECHO_MATCH = 0.30;   // 試合中の響きの量(メニューでは0=響かせない)

/* ---- 環境音 ----
   beds = 鳴り続ける層。[フィルタ, 周波数, Q, 音量, 揺れの速さHz, 揺れの幅Hz] を共有ノイズに通す
   calls = ときどき鳴る音。[名前, 最短秒, 最長秒] */
const AMB_BEDS = {
  breeze:  ['bandpass',  480, 0.8, 0.050, 0.10, 220],
  gale:    ['bandpass',  640, 1.1, 0.115, 0.17, 330],
  whistle: ['bandpass', 1500, 9.0, 0.060, 0.13, 420],   // 吹雪の「ヒュー」
  rain:    ['highpass', 1700, 0.4, 0.050, 0.07, 160],
  rainLow: ['bandpass',  620, 0.6, 0.045, 0.09, 80],    // 地面を打つ低いほう
  sand:    ['bandpass', 3000, 0.7, 0.050, 0.21, 900],
  rumble:  ['lowpass',   140, 0.7, 0.170, 0.08, 40],
  sea:     ['lowpass',   520, 0.5, 0.050, 0.11, 260],
};
const AMB_WEATHER = {
  clear:  { beds:['breeze'] }, sunset: { beds:['breeze'], calls:[['cricket',2,5]] },
  night:  { beds:['breeze'], calls:[['cricket',0.9,2.2],['owl',9,20]], quietLand:true },
  aurora: { beds:['breeze','whistle'], calls:[['shimmer',5,11]], quietLand:true },
  rain:   { beds:['rain','rainLow','breeze'], calls:[['drop',0.15,0.7]], quietLand:true },
  snow:   { beds:['gale','whistle'], quietLand:true },
  sand:   { beds:['sand','gale'], quietLand:true },
  ash:    { beds:['rumble','breeze'], calls:[['crackle',0.5,1.8]], quietLand:true },
  mist:   { beds:['breeze'], calls:[['bird',3,8],['drop',1,3]] },
};
// 土地の音。天気が荒いとき(quietLand)は鳥や虫が黙る。step=足音の種類
const AMB_LAND = {
  wild:     { calls:[['hawk',12,26]], step:'dirt' },
  kaurea:   { beds:['rumble'], calls:[['crackle',2,6]], step:'rock' },
  papas:    { beds:['whistle'], step:'snow' },
  palepale: { calls:[['bird',3,8],['cicada',7,15]], step:'grass' },
  toble:    { beds:['sea'], calls:[['bird',4,10]], step:'grass' },
  mandy:    { calls:[['hawk',14,30]], step:'sand' },
};
const AMB_CALLS = {
  bird(t){ const f = 2600 + Math.random()*1500, n = 2 + (Math.random()*3|0); for(let i=0;i<n;i++) seTone(t+i*0.13, { freq:f*(1+Math.random()*0.12), freqEnd:f*(0.78+Math.random()*0.5), dur:0.09, vol:0.030, attack:0.012 }); },
  hawk(t){ seTone(t, { freq:2300, freqEnd:1350, dur:0.95, type:'triangle', vol:0.026, attack:0.09 }); seTone(t+0.02, { freq:3450, freqEnd:2030, dur:0.7, vol:0.008, attack:0.09 }); },
  owl(t){ [0,0.42,0.62].forEach((d,i)=> seTone(t+d, { freq:392-i*8, freqEnd:360, dur:i===2?0.5:0.24, vol:0.045, attack:0.05 })); },
  cricket(t){ const f = 4300 + Math.random()*500; for(let i=0;i<4;i++) seTone(t+i*0.055, { freq:f, dur:0.045, vol:0.013, attack:0.008 }); },
  cicada(t){ seNoiseLfo(t, { dur:2.6, volStart:0.004, volEnd:0.028, filterType:'bandpass', filterFreq:4700, filterEnd:5200, lfoFreq:23, lfoDepth:0.7 }); },
  drop(t){ const f = 900 + Math.random()*1500; seTone(t, { freq:f, freqEnd:f*1.7, dur:0.05, vol:0.018, attack:0.003 }); },
  crackle(t){ for(let i=0;i<4;i++) seNoise(t+Math.random()*0.3, { dur:0.03, vol:0.05, filterType:'bandpass', filterFreq:1500+Math.random()*2200 }); },
  shimmer(t){ [79,86,91,98].forEach((m,i)=> seTone(t+i*0.5+Math.random()*0.2, { freq:MIDI(m), dur:2.4, vol:0.012, attack:0.6 })); },
};
const AMB_FADE_SEC = 1.6;
const matchAmb = { key:null, out:null, srcs:[], calls:[], stepLeft:0, px:0, py:0, foot:0, dash:0 };
function matchAmbOn(){
  return !!(game.started && !game.over && !game.explore && currentMap && audioSettings.se > 0.005);
}
function matchAmbStop(){
  const a = matchAmb, t = actx.currentTime;
  if(a.out){
    a.out.gain.cancelScheduledValues(t); a.out.gain.setTargetAtTime(0.0001, t, AMB_FADE_SEC/4);
    a.srcs.forEach(n=>{ try{ n.stop(t + AMB_FADE_SEC); }catch(e){} });
  }
  a.key = null; a.out = null; a.srcs = []; a.calls = [];
}
function matchAmbStart(key, land, weather){
  matchAmbStop();
  const L = AMB_LAND[land] || {}, W = AMB_WEATHER[weather] || AMB_WEATHER.clear, a = matchAmb, t = actx.currentTime;
  a.key = key; a.step = weather === 'snow' ? 'snow' : (weather === 'rain' ? 'wet' : L.step || 'dirt');
  a.out = actx.createGain(); a.out.gain.setValueAtTime(0.0001, t); a.out.gain.linearRampToValueAtTime(1, t + AMB_FADE_SEC);
  a.out.connect(seGain);
  for(const name of new Set([...W.beds, ...(L.beds || [])])){
    const [type, freq, q, vol, hz, depth] = AMB_BEDS[name];
    const s = actx.createBufferSource(); s.buffer = exNoiseBuf(); s.loop = true; s.playbackRate.value = 0.9 + Math.random()*0.2;
    const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = actx.createGain(); g.gain.value = vol;
    // 揺れは周波数と音量の両方へ(風が強まると高く・大きく聞こえる)
    const lfo = actx.createOscillator(), lf = actx.createGain(), lv = actx.createGain();
    lfo.frequency.value = hz; lf.gain.value = depth; lv.gain.value = vol*0.4;
    lfo.connect(lf); lf.connect(f.frequency); lfo.connect(lv); lv.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(a.out); s.start(t, Math.random()*1.9); lfo.start(t);
    a.srcs.push(s, lfo);
  }
  const wait = c=> t + 1 + Math.random()*c[2];
  a.calls = [...(W.calls || []), ...(W.quietLand ? [] : (L.calls || []))].map(c=> ({ c, at:wait(c) }));
}
/* 曲のスケジューラ(90msごと)から呼ぶ。曲の音量が0でも動く。
   自分の足音とダッシュもここで鳴らす ―― 動いた距離を足していき、歩幅を超えた時刻を割り出して予約する */
const FOOT_STRIDE = 78;   // 1歩の長さ(ワールド座標)
function matchAudioTick(){
  if(!seEchoSend) return;
  const a = matchAmb, on = matchAmbOn(), t = actx.currentTime;
  if(!on){ if(a.key){ matchAmbStop(); seEchoSend.gain.setTargetAtTime(0, t, 0.4); } return; }
  const land = currentMap.real3dTheme || currentMap.key, weather = game.weather || 'clear', key = land + '/' + weather;
  if(a.key !== key){ matchAmbStart(key, land, weather); seEchoSend.gain.setTargetAtTime(SE_ECHO_MATCH, t, 0.4); a.px = player.x; a.py = player.y; }
  for(const s of a.calls) if(t >= s.at){ AMB_CALLS[s.c[0]](t + 0.02); s.at = t + s.c[1] + Math.random()*(s.c[2] - s.c[1]); }
  const d = Math.hypot(player.x - a.px, player.y - a.py);
  a.px = player.x; a.py = player.y;
  if(!player.alive || d > 200) return;
  if(player.dashTimer > 0 && a.dash <= 0) playSe('dash');
  a.dash = player.dashTimer;
  if(player.dashTimer > 0 || d < 1){ a.foot = d < 1 ? FOOT_STRIDE*0.6 : 0; return; }
  a.foot += d;
  if(a.foot >= FOOT_STRIDE){ const k = 1 - (a.foot - FOOT_STRIDE)/d; a.foot %= FOOT_STRIDE; a.side = !a.side; playSe('step', { at:0.09*Math.max(0, Math.min(1, k)), side:a.side, kind:a.step }); }
}
// 稲光(real3d_weather.js)が光ったときに呼ばれる。光ってから遅れて轟く
function matchThunder(){
  if(!actx || !matchAmbOn() || !seEchoSend) return;
  const t = actx.currentTime + 0.5 + Math.random()*1.7, far = Math.random();
  if(far < 0.4) seNoise(t, { dur:0.22, vol:0.34, filterType:'highpass', filterFreq:900 });   // 近い雷の裂ける音
  seNoiseLfo(t, { dur:3.4, volStart:0.42 - far*0.2, volEnd:0.10, filterFreq:420 - far*180, filterEnd:70, lfoFreq:6 + Math.random()*4, lfoDepth:0.6 });
  seTone(t, { freq:58, freqEnd:30, dur:2.2, vol:0.30 - far*0.12, attack:0.04 });
}
window.__aramonThunder = matchThunder;

/* =====================================================================
   試合中の曲(残り6人以上。5人以下からは実音源)
   8小節で1周。lv 0=探り合い(低い持続音と爪弾き) / 1=太鼓と刻み / 2=金管と旋律まで全部。
   マップごとに tr(高さ)・lead(旋律の楽器)・pick(爪弾きの楽器)を変える
===================================================================== */
const MATCH_CHORDS = [[50,57,62,65],[50,57,60,65],[46,53,58,62],[48,55,60,64],[50,57,62,65],[43,50,55,58],[46,53,58,62],[45,52,57,61]];   // Dm Dm7 B♭ C Dm Gm B♭ A
const MATCH_MEL = [[0,69,6],[6,74,2],[8,77,8],[16,76,4],[20,74,4],[24,72,8],[32,70,6],[38,74,2],[40,77,8],[48,79,6],[54,76,2],[56,72,8],
                   [64,81,6],[70,79,2],[72,77,8],[80,79,4],[84,77,4],[88,74,8],[96,77,4],[100,76,4],[104,74,4],[108,70,4],[112,73,6],[118,76,2],[120,81,8]];
const MATCH_OSTI = [0,2,3,1,2,3,0,2,3,1,2,0,3,2,1,2];   // 弦の刻み(和音の何番目を弾くか)
const MATCH_BGM_LAND = {
  wild:{ tr:0, lead:'flute', pick:'pluck' }, kaurea:{ tr:-3, lead:'brass', pick:'pluck' }, papas:{ tr:2, lead:'bell', pick:'bell' },
  palepale:{ tr:0, lead:'flute', pick:'marimba' }, toble:{ tr:3, lead:'flute', pick:'pluck' }, mandy:{ tr:-1, lead:'reed', pick:'marimba' },
};
let matchBus = null;
function matchBgmBus(){
  if(matchBus) return matchBus;
  const m = actx.createGain(), soft = actx.createBiquadFilter(), dl = actx.createDelay(1), fb = actx.createGain(), wet = actx.createGain(), damp = actx.createBiquadFilter();
  m.gain.value = 0.74; soft.type = 'lowpass'; soft.frequency.value = 1900; soft.Q.value = 0.4;
  dl.delayTime.value = 0.36; fb.gain.value = 0.32; wet.gain.value = 0.26; damp.type = 'lowpass'; damp.frequency.value = 2400;
  soft.connect(m); m.connect(bgmTrackGain); m.connect(dl); dl.connect(damp); damp.connect(fb); fb.connect(dl); damp.connect(wet); wet.connect(bgmTrackGain);
  return matchBus = { g:m, soft };
}
function matchLead(kind, bus, t, n, dur, vol){
  if(kind === 'bell'){ exBell(bus.g, t, n + 12, vol*0.7, 1.8); return; }
  if(kind === 'flute'){ exFlute(bus.g, t, n, dur, vol); return; }
  const w = kind === 'brass' ? 'sawtooth' : 'square', o = kind === 'brass' ? -12 : 0;
  exTone(bus.soft, t, MIDI(n + o), dur, w, vol*0.55, 'pad', -5); exTone(bus.soft, t, MIDI(n + o), dur, w, vol*0.55, 'pad', 5);
}
function bgmBattleStep(step, t, lv){
  const L = MATCH_BGM_LAND[currentMap ? currentMap.real3dTheme || currentMap.key : ''] || MATCH_BGM_LAND.wild;
  const bus = matchBgmBus(), d = bgmStepDur(), s = step % 128, bar = s >> 4, sb = s & 15, round = step >> 7;
  const c = MATCH_CHORDS[bar].map(n=> n + L.tr);
  if(sb === 0){
    // 弦の持続和音(少しずらした2声)と、腹に響く低音
    c.slice(1).forEach(n=>{ exTone(bus.soft, t, MIDI(n), d*16.5, 'sawtooth', 0.017 + lv*0.004, 'pad', -8); exTone(bus.soft, t, MIDI(n), d*16.5, 'sawtooth', 0.017 + lv*0.004, 'pad', 8); });
    exTone(bus.g, t, MIDI(c[0] - 12), d*15, 'triangle', 0.10, 'pad');
  }
  // 爪弾き: 序盤の主役。人数が減ると刻みに席をゆずって小さくなる
  if([0,3,6,10,12].includes(sb)){
    const n = c[(sb*5 + bar) % 4] + 12, v = lv ? 0.035 : 0.065;
    if(L.pick === 'marimba') exMarimba(bus.g, t, n, v*1.3); else if(L.pick === 'bell') exBell(bus.g, t, n + 12, v*0.6, 1.2); else exTone(bus.g, t, MIDI(n), d*5, 'triangle', v, 'pluck');
  }
  // 太鼓: 序盤は小節の頭だけ、中盤から畳みかける
  if(sb === 0 || (lv >= 1 && (sb === 6 || sb === 10))) exTaiko(bus.g, t, sb ? 0.30 : 0.44, true);
  if(lv >= 1 && (sb === 4 || sb === 12 || (lv >= 2 && sb === 14))) exTaiko(bus.g, t, 0.22, false);
  if(bar === 7 && sb >= 10 && lv >= 1) exTaiko(bus.g, t, 0.12 + (sb - 10)*0.04, false);
  if(lv >= 1 && sb % 2 === 0) exHit(bus.g, t, 0.035, 'highpass', 7200, sb % 4 === 2 ? 0.055 : 0.03);
  if(lv >= 1){
    // 弦の刻み: 中盤は8分、終盤は16分
    if(lv >= 2 || sb % 2 === 0) exTone(bus.soft, t, MIDI(c[MATCH_OSTI[sb]] + 12), d*1.1, 'sawtooth', sb % 4 === 0 ? 0.050 : 0.034, 'pluck');
    if(sb % 4 === 0 || sb === 14) exTone(bus.soft, t, MIDI(c[0] - 12), d*2, 'sawtooth', 0.10, 'pluck');
  }
  if(lv >= 2){
    if(sb === 4 || sb === 12) exHit(bus.g, t, 0.16, 'bandpass', 1800, 0.22, 0.8);
    if(s === 0 || s === 64) exHit(bus.g, t, 1.5, 'highpass', 4600, 0.10);
    if(sb === 0 || sb === 6) c.slice(1).forEach(n=> exTone(bus.soft, t, MIDI(n), d*(sb ? 2 : 4), 'sawtooth', 0.045, 'pluck'));
  }
  // 旋律: 序盤は2周に1度だけ遠くから聞こえ、終盤は毎周はっきり鳴る
  if(lv >= 2 || (round % 2 === 1)) for(const [ms, n, len] of MATCH_MEL) if(ms === s) matchLead(lv >= 2 ? 'brass' : L.lead, bus, t, n + L.tr, d*len*0.96, lv >= 2 ? 0.085 : 0.05);
}

/* =====================================================================
   効果音の作り直し(名前は audio.js の SE_DEFS と同じ=呼ぶ側はそのまま)
===================================================================== */
// 打撃の芯: 高さが落ちる正弦。どの重い音もこれを土台にする
function seThump(t, freq, end, dur, vol){ seTone(t, { freq, freqEnd:end, dur, type:'sine', vol, attack:0.003 }); }
// 金管ふうの1音(少しずらしたノコギリ波2本+下の支え)。勝利の曲に使う
function seBrass(t, f, dur, vol){
  const lp = actx.createBiquadFilter(), g = actx.createGain();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(3200, t + 0.06); lp.frequency.linearRampToValueAtTime(1500, t + dur);
  g.gain.value = seCurrentBoost; lp.connect(g); g.connect(seGain);
  exTone(lp, t, f, dur, 'sawtooth', vol*0.5, 'pad', -6); exTone(lp, t, f, dur, 'sawtooth', vol*0.5, 'pad', 6); exTone(lp, t, f/2, dur, 'triangle', vol*0.5, 'pad');
}
/* 技の発射に重ねる属性の色。音は自分の技でしか鳴らないので、自分のモンスターから引く。
   表に無いモンスターは色なし(打ち出す音だけ) */
const SE_ELEMENT_FLAVOR = {
  fire:'flame', phoenix:'flame', ogre:'flame', aqua:'water', leaf:'leaf', spark:'bolt', rock:'stone', warm:'stone',
  ark:'light', god:'light', centaur:'light', fox:'magic', pixie:'magic', illumine:'magic', narga:'water',
  zan:'dark', dullahan:'dark', joker:'dark', mocchi:'soft', hum:'soft', suezo:'soft',
  jelly:'water', gorota:'stone',
};
const SE_FLAVOR = {
  flame(t, d, v){ seNoiseLfo(t, { dur:d+0.25, vol:0.34*v, filterFreq:1500, filterEnd:260, lfoFreq:14, lfoDepth:0.5 }); },
  water(t, d, v){ for(let i=0;i<4;i++){ const f = 500 + Math.random()*700; seTone(t+i*0.035, { freq:f, freqEnd:f*2.1, dur:0.09, vol:0.16*v, attack:0.006 }); } seNoise(t, { dur:d, vol:0.24*v, filterType:'bandpass', filterFreq:1700, filterEnd:600 }); },
  leaf(t, d, v){ for(let i=0;i<3;i++) seNoise(t+i*0.04, { dur:0.09, vol:0.22*v, filterType:'bandpass', filterFreq:4200 - i*700, filterEnd:1800 }); },
  bolt(t, d, v){ for(let i=0;i<5;i++) seNoise(t+i*0.022+Math.random()*0.01, { dur:0.022, vol:0.34*v, filterType:'highpass', filterFreq:3200 }); seTone(t, { freq:2400, freqEnd:140, dur:d*0.8, type:'sawtooth', vol:0.15*v }); },
  stone(t, d, v){ seNoise(t, { dur:d+0.08, vol:0.42*v, filterFreq:720, filterEnd:130 }); for(let i=0;i<3;i++) seNoise(t+0.05+i*0.05, { dur:0.03, vol:0.18*v, filterType:'bandpass', filterFreq:1100+i*350 }); },
  light(t, d, v){ [1568,2349,3136].forEach((f,i)=> seTone(t+i*0.012, { freq:f*0.94, freqEnd:f, dur:d+0.22, vol:(0.13-i*0.03)*v })); },
  magic(t, d, v){ [1175,1760,2637].forEach((f,i)=> seTone(t+i*0.04, { freq:f, freqEnd:f*1.12, dur:0.2, type:'triangle', vol:0.10*v })); },
  dark(t, d, v){ seTone(t, { freq:330, freqEnd:78, dur:d+0.12, type:'sawtooth', vol:0.20*v }); seTone(t, { freq:349, freqEnd:74, dur:d+0.12, type:'sawtooth', vol:0.16*v }); },
  soft(t, d, v){ seTone(t, { freq:300, freqEnd:760, dur:0.12, vol:0.30*v, attack:0.006 }); seTone(t+0.05, { freq:620, freqEnd:880, dur:0.1, vol:0.12*v }); },
};
Object.assign(SE_DEFS, {
  // 強い範囲技が自分へ向いた合図「キィン」(ためが始まった瞬間に1回)
  readWarn(t){
    seTone(t, { freq:1180, freqEnd:1760, dur:0.16, type:'triangle', vol:0.34, attack:0.004 });
    seTone(t+0.09, { freq:2350, dur:0.22, type:'sine', vol:0.16, attack:0.003 });
  },
  // 技の発射。打ち出しの「ドッ」+空気の抜け+属性の色
  fire(t, o){
    const kind = o.kind || 'single', flavor = SE_FLAVOR[SE_ELEMENT_FLAVOR[o.el || (player && player.element)]];
    if(kind === 'aoe'){
      const d = Math.min(2.8, Math.max(0.7, o.dur || 0.9));
      seThump(t, 130, 30, 0.6, 0.62);
      seNoise(t, { dur:0.16, vol:0.46, filterFreq:2600, filterEnd:240 });
      seNoiseLfo(t+0.05, { dur:d, volStart:0.40, volEnd:0.18, filterFreq:900, filterEnd:110, lfoFreq:9, lfoDepth:0.4 });
      seTone(t, { freq:56, freqEnd:36, dur:d, vol:0.30 });
      if(flavor){ flavor(t, 0.4, 0.9); flavor(t+0.22, 0.5, 0.5); }
    } else if(kind === 'burst'){
      for(let i=0;i<3;i++){
        const u = t + i*0.09;
        seThump(u, 210, 70, 0.09, 0.40);
        seNoise(u, { dur:0.055, vol:0.40, filterType:'bandpass', filterFreq:3000, filterEnd:900 });
        if(flavor) flavor(u, 0.07, 0.55);
      }
    } else {
      seThump(t, 190, 48, 0.2, 0.60);
      seNoise(t, { dur:0.035, vol:0.50, filterType:'highpass', filterFreq:2200 });
      seNoise(t, { dur:0.2, vol:0.40, filterType:'bandpass', filterFreq:1900, filterEnd:320 });
      if(flavor) flavor(t+0.01, 0.16, 1);
    }
  },
  // 命中: 乾いた「カッ」+短い芯。何度も鳴るので軽く、少しずつ高さを変えて単調にしない
  hitDealt(t){
    const k = 0.94 + Math.random()*0.12;
    seNoise(t, { dur:0.022, vol:0.30, filterType:'highpass', filterFreq:3800 });
    seThump(t, 420*k, 180*k, 0.055, 0.26);
    seTone(t+0.004, { freq:2350*k, freqEnd:1900*k, dur:0.06, type:'triangle', vol:0.17, attack:0.002 });
  },
  // 被弾: 体に食い込む重さ+一瞬の詰まり
  hitTaken(t){
    seThump(t, 165, 36, 0.34, 0.80);
    seNoise(t, { dur:0.10, vol:0.46, filterFreq:1500, filterEnd:220 });
    seNoise(t+0.012, { dur:0.045, vol:0.26, filterType:'bandpass', filterFreq:2500 });
    seTone(t, { freq:98, freqEnd:62, dur:0.22, type:'sawtooth', vol:0.18 });
  },
  // 撃破: 斬り抜ける音 → 重い一打 → 澄んだ2音(倒したことが音だけで分かる)
  kill(t){
    seNoise(t, { dur:0.09, vol:0.42, filterType:'bandpass', filterFreq:5200, filterEnd:1300 });
    seThump(t+0.05, 150, 32, 0.42, 0.78);
    seNoise(t+0.05, { dur:0.2, vol:0.34, filterFreq:1700, filterEnd:200 });
    [[0.10,988,0.17],[0.19,1480,0.20]].forEach(([d,f,v])=>{ seTone(t+d, { freq:f, dur:0.55, vol:v, attack:0.003 }); seTone(t+d, { freq:f*2.76, dur:0.22, vol:v*0.35, attack:0.002 }); });
  },
  miss(t){ seNoise(t, { dur:0.16, vol:0.20, filterType:'bandpass', filterFreq:2300, filterEnd:480 }); seTone(t, { freq:420, freqEnd:210, dur:0.12, vol:0.06, attack:0.02 }); },
  // 拾った: つかむ「コッ」+明るい2音
  pickup(t){
    seNoise(t, { dur:0.03, vol:0.16, filterType:'bandpass', filterFreq:1800 });
    seTone(t, { freq:784, dur:0.16, type:'triangle', vol:0.34 });
    seTone(t+0.07, { freq:1175, dur:0.26, type:'triangle', vol:0.34 }); seTone(t+0.07, { freq:2350, dur:0.2, vol:0.10 });
  },
  // 鍛えた: 和音を駆け上がり、最後に鈴が残る
  train(t){
    [523,659,784,1047].forEach((f,i)=>{ seTone(t+i*0.075, { freq:f, dur:0.34, type:'triangle', vol:0.28 }); seTone(t+i*0.075, { freq:f*2, dur:0.18, vol:0.09 }); });
    seTone(t+0.32, { freq:1568, dur:0.8, vol:0.17 }); seTone(t+0.32, { freq:4327, dur:0.35, vol:0.045 });
  },
  noGuts(t){ [0,0.11].forEach(d=>{ seTone(t+d, { freq:208, freqEnd:165, dur:0.085, type:'square', vol:0.20 }); seNoise(t+d, { dur:0.03, vol:0.10, filterType:'bandpass', filterFreq:900 }); }); },
  // 安全圏の予告: 遠くの警笛2つ
  zoneWarn(t){
    [0,0.52].forEach((d,i)=>{ const f = i ? 311 : 370;
      seTone(t+d, { freq:f, dur:0.46, type:'sawtooth', vol:0.11, attack:0.04 }); seTone(t+d, { freq:f*1.006, dur:0.46, type:'sawtooth', vol:0.11, attack:0.04 }); seTone(t+d, { freq:f*2, dur:0.4, vol:0.16, attack:0.04 }); });
    seThump(t, 70, 40, 0.6, 0.34);
  },
  // 勝利: 金管の主題(前打ち3つ → 上がって大団円)+ティンパニ+鈴
  fanfare(t){
    [0,0.16,0.32].forEach(d=> [392,523].forEach(f=> seBrass(t+d, f, 0.15, 0.17)));
    [392,523,659].forEach(f=> seBrass(t+0.5, f, 0.62, 0.17)); seThump(t+0.5, 110, 55, 0.5, 0.42);
    [440,587,698].forEach(f=> seBrass(t+1.18, f, 0.34, 0.17)); [494,622,784].forEach(f=> seBrass(t+1.56, f, 0.34, 0.17));
    for(let i=0;i<8;i++) seThump(t+1.5+i*0.055, 105, 60, 0.12, 0.10+i*0.03);
    [262,392,523,659,784,1047].forEach(f=> seBrass(t+1.98, f, 1.9, 0.15)); seThump(t+1.98, 110, 45, 0.9, 0.55);
    seNoise(t+0.5, { dur:0.7, vol:0.09, filterType:'highpass', filterFreq:5200 }); seNoise(t+1.98, { dur:1.6, vol:0.15, filterType:'highpass', filterFreq:4600 });
    [1047,1319,1568,2093,2637].forEach((f,i)=> seTone(t+2.12+i*0.085, { freq:f, dur:1.2, vol:0.09 }));
  },
  // 敗北: 低い弦が沈み、遠い太鼓が1つ
  sad(t){
    [[0,440],[0.5,392],[1.0,349],[1.5,330]].forEach(([d,f],i)=>{ const len = i===3 ? 1.7 : 0.62;
      seBrass(t+d, f/2, len, 0.17); seTone(t+d, { freq:f, dur:len, type:'triangle', vol:0.20, attack:0.07 }); });
    [220,262].forEach(f=> seTone(t+1.5, { freq:f, dur:1.7, vol:0.12, attack:0.2 })); seThump(t+1.5, 72, 38, 1.1, 0.42);
  },
  // 足音。kind=地面(土・草・雪・砂・岩・ぬれた地面)。左右で高さを少し変える
  step(t, o){
    const u = t + (o.at || 0), k = o.side ? 1.08 : 0.94, [ft, ff, fv, dur] = SE_STEP[o.kind] || SE_STEP.dirt;
    seNoise(u, { dur, vol:fv, filterType:ft, filterFreq:ff*k*(0.93 + Math.random()*0.14) });
    seThump(u, 105*k, 52, 0.07, 0.085);
    if(o.kind === 'wet') seTone(u+0.02, { freq:700*k, freqEnd:1300, dur:0.05, vol:0.025 });
  },
  dash(t){ seNoise(t, { dur:0.30, vol:0.34, filterType:'bandpass', filterFreq:700, filterEnd:3400 }); seNoise(t+0.05, { dur:0.24, vol:0.14, filterType:'highpass', filterFreq:3000 }); seThump(t, 140, 62, 0.13, 0.32); },
  // ピン: 敵=固い2連 / 場所=やわらかい2音
  ping(t, o){
    if(o.kind === 'enemy') [0,0.10].forEach(d=>{ seTone(t+d, { freq:1318, dur:0.09, type:'square', vol:0.10 }); seTone(t+d, { freq:1976, dur:0.12, vol:0.16 }); });
    else { seTone(t, { freq:880, dur:0.2, type:'triangle', vol:0.24 }); seTone(t+0.09, { freq:1319, dur:0.36, type:'triangle', vol:0.24 }); }
  },
  // 起き上がった・助けられた
  revive(t){ [392,523,659,784].forEach((f,i)=> seTone(t+i*0.09, { freq:f, dur:0.7, type:'triangle', vol:0.20, attack:0.02 })); seNoiseLfo(t, { dur:1.0, volStart:0.02, volEnd:0.12, filterType:'bandpass', filterFreq:900, filterEnd:5200 }); },
});
const SE_STEP = { dirt:['lowpass',900,0.13,0.07], grass:['bandpass',2600,0.10,0.09], snow:['bandpass',1500,0.17,0.12], sand:['bandpass',2100,0.10,0.11], rock:['bandpass',1250,0.13,0.05], wet:['bandpass',1900,0.14,0.09] };
Object.assign(SE_MIN_GAP, { step:0.12, dash:0.2, ping:0.15, revive:0.5, noGuts:0.6 });
SE_VOL_BOOST.fire = 1.2; SE_VOL_BOOST.fanfare = 0.72;
