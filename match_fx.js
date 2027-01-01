/* 試合の気持ちよさ(命中が続くと音が上がる / 撃破の段 / 結果の点数が駆け上がる / 自己最高)。見た目と音だけで、ダメージや当たり判定は変えない。
   音=audio/match/(tools/sfx/match.py)、筆文字=images/match/(tools/brush_title.py)。経緯は .claude/plans/juice.md */
const MATCH_FX = { on:true };             // false にすると従来の音と帯に戻る
const MFX = {
  chainSec: 1.5,                          // この間に次が当たれば音が1段上がる(render.js の DMG_CHAIN_SEC と同じ長さ)
  scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],   // 上がり方(半音)。どこで止まっても濁らない並び
  every: 5,                               // この回数ごとに駆け上がる音と輪
  stopSec: [0, .05, .07, .09, .12, .16], stopScale: .12,   // 撃破の瞬間だけ時間が重くなる(秒。1人で遊ぶときだけ)
  countMs: 900, bestSec: 2.9,             // 結果の数字が回る長さ / 自己最高の一幕
};
const MFX_BUF = {}; let mfxAsked = false;
const mfxState = { hits:0, until:0, stopUntil:0, src:null };
function mfxOn(){ return MATCH_FX.on; }
function mfxLoad(){
  if(!MATCH_FX.on) return;
  if(!mfxState.pics){ mfxState.pics = ['k1', 'k2', 'k3', 'k4', 'k5', 'best'].map((n)=>{ const i = new Image(); i.src = `images/match/${n}.webp`; return i; }); }
  if(mfxAsked || !actx) return; mfxAsked = true;
  ['thud', 'note', 'milestone', 'kill1', 'kill2', 'kill3', 'kill4', 'kill5', 'roll', 'stamp', 'best'].forEach((n)=>
    fetch(`audio/match/${n}.mp3`).then((r)=>{ if(!r.ok) throw 0; return r.arrayBuffer(); }).then((a)=> actx.decodeAudioData(a)).then((b)=>{ MFX_BUF[n] = b; }).catch(()=>{}));
}
// 鳴らせたら true(読めていなければ false。呼ぶ側が従来の音を鳴らす)
function mfxPlay(n, vol, semi, at){
  const b = MFX_BUF[n]; if(!MATCH_FX.on || !b || !actx) return false; if(audioSettings.se <= .005) return true;
  const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; s.playbackRate.value = Math.pow(2, (semi || 0)/12); g.gain.value = vol; s.connect(g); g.connect(seGain); s.start(actx.currentTime + (at || 0)); mfxState.last = s; return true;
}
/* 自分の攻撃が当たった。続くほど音程が上がる。スキン専用の命中音があるときは、それに音程だけを重ねる */
function mfxHit(skinSe){
  if(!MATCH_FX.on || !MFX_BUF.note) return false;
  mfxState.hits = matchTime < mfxState.until ? mfxState.hits + 1 : 1; mfxState.until = matchTime + MFX.chainSec;
  const n = mfxState.hits, S = MFX.scale, k = Math.min(n - 1, S.length - 1);
  if(!skinSe) mfxPlay('thud', .55);
  mfxPlay('note', .26 + .022*k, S[k]);
  if(n % MFX.every === 0) mfxPlay('milestone', .42, Math.min(7, (n/MFX.every - 1)*2));
  return !skinSe;
}
// 与えたダメージの合計の横に「何回目か」を出し、続くほど大きく熱い色にする
function mfxChainLook(el){
  if(!MATCH_FX.on) return; const n = matchTime < mfxState.until ? mfxState.hits : 1;
  el.dataset.hits = n > 1 ? `${n} HIT` : ''; el.dataset.heat = n >= 15 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0; el.style.setProperty('--mfx-k', (1 + Math.min(n - 1, 14)*.018).toFixed(3));
  if(n > 1 && n % MFX.every === 0) replayAnim(document.getElementById('mfxRing'), 'on');
}
// 撃破。帯の代わりに筆文字を叩きつける。出せたら true
function mfxKill(streak){
  if(!MATCH_FX.on) return false; const k = Math.min(5, Math.max(1, streak)), el = document.getElementById('mfxKill'), im = el.querySelector('img'), p = mfxState.pics && mfxState.pics[k - 1];
  if(netState.mode !== 'multi') mfxState.stopUntil = performance.now() + MFX.stopSec[k]*1000;
  if(!p || !p.complete || !p.naturalWidth) return false;
  im.src = p.src; el.dataset.k = k; replayAnim(el, 'on'); const e = document.getElementById('mfxEdge'); e.dataset.k = k; replayAnim(e, 'on'); return true;
}
function mfxHasKill(){ return MATCH_FX.on && !!MFX_BUF.kill1; }
function mfxBestReady(){ const p = MATCH_FX.on && mfxState.pics && mfxState.pics[5]; return !!(p && p.complete && p.naturalWidth); }
function mfxKillSound(){   // 連続数は showKillBanner が数える(音はその後に呼ぶ)
  const k = Math.min(5, Math.max(1, combatFeel.streak)); return mfxPlay('kill' + k, .62 + .05*k);
}
function mfxTimeScale(){ return MATCH_FX.on && netState.mode !== 'multi' && performance.now() < mfxState.stopUntil ? MFX.stopScale : 1; }
function mfxReset(){ mfxState.hits = 0; mfxState.until = 0; mfxState.stopUntil = 0; ['mfxKill', 'mfxEdge', 'mfxRing'].forEach((i)=> document.getElementById(i).classList.remove('on')); mfxLoad(); }

/* ---------- 結果の画面 ---------- */
// 数字が回っている間の刻み。終わりに近いほど高く・間が開き、止まる瞬間に一打
function mfxCount(ms){
  if(!MATCH_FX.on || !MFX_BUF.roll) return; const T = ms/1000; for(let i = 0, n = 22; i < n; i++){ const p = i/n; mfxPlay('roll', .16 + .2*p, Math.round(p*14), T*(1 - Math.pow(1 - p, .62))); } mfxPlay('stamp', .8, 0, T);
  rsStep(640 + ms, ()=> document.querySelectorAll('#rsPerf .resultStats .num').forEach((e)=> replayAnim(e, 'mfx-land')));
}
// 自己最高: 一瞬の静けさ → 筆文字が落ちる → 硬貨の雨。タップで終わる
function mfxBest(done){
  if(!mfxBestReady()) return false; const p = mfxState.pics[5];
  const el = document.getElementById('mfxBest'), coins = el.querySelector('.mfx-coins'); let end = false;
  el.querySelector('img').src = p.src; coins.innerHTML = Array.from({ length:26 }, (_, i)=> `<i style="left:${(i*37 + 11) % 100}%;animation-delay:${(.85 + (i*7 % 13)*.09).toFixed(2)}s;--r:${(i*53 % 360)}deg;--s:${.7 + (i*29 % 10)*.07}"></i>`).join('');
  const hl = /自己ベスト更新[!！]?\s*(.+)/.exec(document.getElementById('resultHighlight').textContent || ''); el.querySelector('b').textContent = hl ? hl[1] : '';   // 何が最高だったのか
  el.classList.remove('hidden'); replayAnim(el, 'on'); mfxPlay('best', .95); const src = mfxState.last;
  const fin = ()=>{ if(end) return; end = true; clearTimeout(tm); el.removeEventListener('click', tap); el.classList.add('hidden'); el.classList.remove('on'); if(done) done(); };
  const t0 = performance.now(), tap = (e)=>{ e.stopPropagation(); if(performance.now() - t0 < 1100) return; if(src) try{ src.stop(actx.currentTime + .05); }catch(_){} fin(); }, tm = setTimeout(fin, MFX.bestSec*1000);
  el.addEventListener('click', tap); return true;
}
