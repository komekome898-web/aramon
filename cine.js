/* =====================================================================
   試合の節目の演出: カメラの動き・時間割・文字(召喚=試合の始まり / 決着=勝ったとき)

   ・立体の石と光は cine3d.js(window.__aramonCine)、体の動きは mon3d.js が持つ。ここは「いつ・どこから見せるか」だけ
   ・**カメラは描く1コマの間だけ動かす**(cineCamApply → 描画 → cineCamRestore)。camPos / camState の本当の値は変えないので、
     演出が途中で切れても試合の視点は壊れない。2Dの project() も3Dの地面も同じ値を読むので両方そろって動く
   ・召喚の時計は introState(combat.js)、決着の時計は matchFinishFreezeUntil(ui.js)。ここでは時計を持たない
   ===================================================================== */
/* 召喚の時間割(秒)。音(combat.js の SUMMON_CHUPIIN_AT / SUMMON_IMPACT_AT)と柱の落下・着地が合う値。
   back から end にかけて、ふだんの肩越しの視点へ回り込んで戻る */
const SUMMON_T = { rise:0.7, fall:0.45, hit:1.25, show:3.0, back:3.35, out:4.2, end:4.9 };
/* 勝ったときの台。石がすぐせり上がり、柱が立ち、光が昇りつづける(消えない) */
const VICTORY_T = { rise:0.35, fall:0.1, hit:0.4, show:2.6, back:99, out:99, end:100 };
const CINE_OTHERS = 5;             // 自分のほかに柱を立てる相手の数(近い順)。多いと重い
const CINE_OTHERS_RANGE = 1500;
const CINE_BAR = 0.085;            // 上下の黒帯(画面の高さの割合)

const cineSmooth = (x)=> x*x*(3 - 2*x);
const cineSeg = (t, a, b)=> clamp((t - a)/(b - a), 0, 1);
let cineSaved = null;              // 描く前の本当の視点
let cineRoared = false;
let victoryYaw = null;

// 召喚の経過秒。出していなければ -1(レイドは召喚の代わりにボスの出現を見せる。raid_cine.js)
function summonElapsed(){ return introState.active && !game.raid ? introState.duration - introState.timer : -1; }
// 勝ちの演出の経過秒。出していなければ -1
function victoryElapsed(){
  if(!victoryWorldOn() || !matchFinishFreezeActive()) return -1;
  return (MATCH_FINISH_ANIM_MS - (matchFinishFreezeUntil - performance.now()))/1000;
}
// 勝ちを「戦った場所で」見せられるか(自分が立っていて、3Dで描けている)
function victoryWorldOn(){ return document.body.classList.contains('cine-win'); }
function canVictoryWorld(){
  const m3 = window.__aramonMon3D;
  return !!(player && player.alive && !game.explore && m3 && m3.tile(player) && !spectatingNow());
}
// 演出の視点で見ている間は、頭上のHPバーや名前、落ちている物の名前を出さない
function cineHidesLabels(){ return !!cineSaved; }
function cineBodyH(e){ return BODY_H_RATIO*2*e.radius*entityDrawScale(e); }

/* 視点を決める。off=自分の正面から測った角度(0=顔の正面、π=背中) / dist・rise=体の高さの何倍か / look=見る高さ */
function cineCamPose(){
  let t = summonElapsed();
  if(t >= 0){
    const k = cineSmooth(cineSeg(t, SUMMON_T.back, SUMMON_T.end - 0.05));
    const sky = cineSmooth(cineSeg(t, 0.25, 0.75))*(1 - cineSmooth(cineSeg(t, SUMMON_T.hit - 0.1, SUMMON_T.hit + 0.5)));   // 柱が降る間は見上げる
    return { yaw:camState.yaw, off:0.95 - 0.55*cineSmooth(cineSeg(t, 0, SUMMON_T.back)), dist:2.5 - 0.45*cineSmooth(cineSeg(t, SUMMON_T.hit, SUMMON_T.show)) + 0.5*sky,
             rise:0.30 + 0.35*cineSeg(t, 0, SUMMON_T.back), look:0.50 + 0.8*sky, k,
             shake: t > SUMMON_T.hit ? Math.exp(-(t - SUMMON_T.hit)*6) : 0 };
  }
  t = victoryElapsed();
  if(t >= 0){
    if(victoryYaw == null) victoryYaw = player.facingAngle || camState.yaw;
    const e = cineSmooth(cineSeg(t, 0, 0.45));
    return { yaw:victoryYaw, off:1.1 - 0.75*cineSmooth(cineSeg(t, 0, 2.6)), dist:2.7 - 0.5*cineSmooth(cineSeg(t, 0.2, 2.6)), rise:0.22, look:0.42, k:1 - e, noOrbit:true,
             shake: t > VICTORY_T.hit ? Math.exp(-(t - VICTORY_T.hit)*7)*0.6 : 0 };
  }
  victoryYaw = null;
  return null;
}
function cineCamApply(){
  cineCamRestore();
  if(raidCamApply()) return;
  const c = player ? cineCamPose() : null;
  const on = !!c && summonElapsed() >= 0 && c.k < 0.75;
  if(document.body.classList.contains('cine-intro') !== on) document.body.classList.toggle('cine-intro', on);
  if(!c || c.k >= 1) return;
  cineSaved = { x:camPos.x, y:camPos.y, z:camPos.z, yaw:camState.yaw, pitch:camState.pitch };
  const h = cineBodyH(player), k = c.k, P = player;
  // 肩越しの視点(k=1)と演出の視点(k=0)を、体のまわりの角度・距離・高さで混ぜる(直線で結ぶと体を突き抜ける)
  const camA = Math.atan2(cineSaved.y - P.y, cineSaved.x - P.x), camD = Math.hypot(cineSaved.x - P.x, cineSaved.y - P.y);
  let a = c.yaw + c.off; a = a + angleDiff(camA, a)*k;
  if(!c.noOrbit) a = c.yaw + c.off + (Math.PI - c.off)*k;
  let d = lerp(h*c.dist, camD, k);
  const clear = raycastObstacleDistance(P.x, P.y, a, d + 20) - 14;      // 間に岩や木があれば手前へ寄る
  d = Math.max(h*1.15, Math.min(d, clear));
  camPos.x = P.x + Math.cos(a)*d; camPos.y = P.y + Math.sin(a)*d;
  camPos.z = Math.max(lerp((P.z||0) + h*c.rise, cineSaved.z, k), groundZAt(camPos.x, camPos.y) + 12);
  const look = -Math.atan2((P.z||0) + h*c.look - camPos.z, d);
  camState.yaw = a + Math.PI; camState.pitch = lerp(look, cineSaved.pitch, k);
  if(c.shake > 0.02){ const s = c.shake*h*0.05, w = performance.now()*0.06; camPos.z += Math.sin(w*1.7)*s; camPos.x -= Math.sin(camState.yaw)*Math.sin(w)*s; camPos.y += Math.cos(camState.yaw)*Math.sin(w)*s; }
}
function cineCamRestore(){
  if(!cineSaved) return;
  camPos.x = cineSaved.x; camPos.y = cineSaved.y; camPos.z = cineSaved.z;
  camState.yaw = cineSaved.yaw; camState.pitch = cineSaved.pitch;
  cineSaved = null;
}

/* 石と光。layer='back' はモンスターを描く前、'front' は描いた後。3Dで描けなければ false(呼ぶ側が従来の絵で描く) */
let cineTargets = null;
function cineDrawLayer(layer){
  const C = window.__aramonCine; if(!C || !player) return false;
  const v = victoryElapsed(), t = v >= 0 ? v : summonElapsed();
  if(t < 0) return true;
  if(layer === 'back' || !cineTargets){
    const near = (e)=> Math.hypot(e.x - camPos.x, e.y - camPos.y);
    const others = v >= 0 ? [] : entities.filter(e=> e !== player && e.alive && near(e) < CINE_OTHERS_RANGE && project(e.x, e.y, e.z||0) && !occludedByMountain(e.x, e.y, e.z||0));
    others.sort((a, b)=> near(a) - near(b));
    cineTargets = [player, ...others.slice(0, renderHeavyLoad ? 2 : CINE_OTHERS)].map(e=> ({ x:e.x, y:e.y, z:e.z||0, r:e.radius, h:cineBodyH(e),
      color: v >= 0 ? '#ffc94a' : ELEMENTS[e.element].color, main:e === player })).sort((a, b)=> near(a) - near(b));
  }
  return C.summon(ctx, cineTargets, { cam:camPos, yaw:camState.yaw, pitch:camState.pitch, fovDeg:effectiveFovDeg(), w:viewW, h:viewH, dpr }, t, v >= 0 ? VICTORY_T : SUMMON_T, layer);
}
/* 現れ方: 着地の光の中で白い影として立ち、光が引くにつれて色が戻る。戻り値は 0〜1 の白さ */
function summonGlow(){
  const t = summonElapsed(); if(t < 0) return 0;
  return 1 - cineSmooth(cineSeg(t, SUMMON_T.hit + 0.45, SUMMON_T.show - 0.2));
}
// 体の動き。光が引くころに吠え、勝ったら喜ぶ
function cineActs(){
  const m3 = window.__aramonMon3D, t = summonElapsed(), v = victoryElapsed();
  if(t < 0 && v < 0){ cineRoared = false; return; }
  if(!m3 || !m3.act || cineRoared) return;
  if(t >= SUMMON_T.show - 0.75){ cineRoared = true; for(const e of entities) if(e.alive) m3.act(e, 'roar'); }
  if(v >= 0.5){ cineRoared = true; m3.act(player, 'joy'); }
}

/* 召喚の文字: 上下の黒帯・名前の札・残り秒 */
function drawSummonTitle(){
  const t = summonElapsed(); if(t < 0 || !player) return;
  const out = cineSmooth(cineSeg(t, SUMMON_T.back, SUMMON_T.out)), bar = viewH*CINE_BAR*cineSmooth(cineSeg(t, 0, 0.35))*(1 - out);
  const S = viewH/390, el = ELEMENTS[player.element];
  ctx.save();
  if(bar > 0.5){ ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, bar); ctx.fillRect(0, viewH - bar, viewW, bar); }
  const inn = cineSmooth(cineSeg(t, SUMMON_T.hit + 0.5, SUMMON_T.hit + 1.0)), a = inn*(1 - out);
  if(a > 0.01){
    const sid = entitySkinId(player), skin = sid && skinMeta(sid), x = viewW*0.075 - (1 - inn)*40*S, y = viewH*0.70;
    ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const g = ctx.createLinearGradient(0, 0, viewW*0.5, 0); g.addColorStop(0, 'rgba(4,7,12,0.72)'); g.addColorStop(1, 'rgba(4,7,12,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - 40*S, viewW*0.5*inn, 66*S);
    ctx.fillStyle = el.color; ctx.fillRect(x - 14*S, y - 32*S, 4*S, 50*S);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(34*S)}px 'Russo One','Rajdhani',sans-serif`; ctx.fillText((skin && skin.name) || el.label, x, y);
    ctx.fillStyle = 'rgba(226,234,245,0.85)'; ctx.font = `600 ${Math.round(13*S)}px 'Rajdhani',sans-serif`; ctx.fillText(player.name || '', x + 1, y + 17*S);
  }
  // 残り秒。最後の3秒だけ大きく
  const n = Math.max(1, Math.ceil(introState.timer)), f = introState.timer - Math.floor(introState.timer), pop = 1 + Math.max(0, f - 0.75)*1.4, big = n <= 3;
  ctx.globalAlpha = big ? 0.96 : 0.8; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 8;
  ctx.font = `bold ${Math.round((big ? 58 : 26)*S*pop)}px 'Rajdhani',sans-serif`;
  ctx.fillText(String(n), viewW*0.88, viewH*0.26);   // 中央は主役が立つので右へ
  ctx.restore();
}

/* =====================================================================
   生まれ直し・覚醒・秘伝の習得(マスモンの画面で出す全画面の演出)

   ・台と光と石は cine3d.js の evolve()、モンスターは画面共通の立体(ui.js の stageLend)。ここは順番と明るさだけ
   ・文字と結果の欄はCSSのアニメーションが持つ。**姿が変わる瞬間(EVO_AT)はCSSの閃光・音と同じ時刻**なので、直すときは両方直す
   ・立体を使えない端末では false を返し、呼んだ側の従来の絵の演出がそのまま流れる
   ===================================================================== */
const EVO_AT = { rebirth:2.76, awaken:2.40, hiden:1.90 };      // 秒。CSS の rbFlash 32.5% / awFlash 46% / hdFlash 50% と同じ
const EVO_COLOR = { rebirth:'#ffc552', awaken:'#9d74ff', hiden:'#ff9a4a' };
let evoRaf = 0, evoHost = null;
/* o={ kind, element, before, after }(before/after=スキンのid。無ければ null) / stage=演出の枠 */
function evoStart(ov, stage, o){
  evoStop();
  const C = window.__aramonCine, M = window.__aramonMon3D;
  if(!C || !C.evolve || !C.ready() || !M || !M.has(o.element)) return false;
  M.preloadSkin(o.element, o.after || null);
  const mk = (tag, cls)=>{ const el = document.createElement(tag); el.className = cls; stage.appendChild(el); return el; };
  const back = mk('canvas', 'evo-layer evo-back'), host = mk('div', 'evo-host'), front = mk('canvas', 'evo-layer evo-front');
  const pic = (sid)=>{ const url = sid && typeof skinnedIconDataUrl === 'function' ? skinnedIconDataUrl(sid) : null; host.querySelectorAll('img').forEach(i=> i.remove());
    host.insertAdjacentHTML('afterbegin', url ? `<img src="${url}" alt="">` : equippedIconImgTag(o.element, ELEMENTS[o.element].label)); };
  evoHost = host; ov.classList.add('is-cine'); pic(o.before);
  stageLend(host, o.element, o.before || null, { yaw:-0.30 });
  const at = EVO_AT[o.kind], q = Math.min(1.5, window.devicePixelRatio || 1), t0 = performance.now(), gb = back.getContext('2d'), gf = front.getContext('2d');
  let changed = false, cam = null;
  const frame = ()=>{
    if(ov.classList.contains('hidden') || evoHost !== host){ evoStop(host); return; }
    evoRaf = requestAnimationFrame(frame);
    const t = (performance.now() - t0)/1000, p = clamp(t/at, 0, 1), a = t - at, w = back.clientWidth, h = back.clientHeight;
    if(a >= 0 && !changed){
      changed = true; if(o.after !== o.before) pic(o.after);
      stageLend(host, o.element, o.after || null, { act:'roar', yaw:-0.30, turn:0.22 });
      if(o.after === o.before && lobbyStage3D && stageShowing(host)) lobbyStage3D.play('roar');
    }
    if(stageShowing(host)) cam = lobbyStage3D.cam;
    for(const [cv, g] of [[back, gb], [front, gf]]){ const W = Math.round(w*q), H = Math.round(h*q); if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; } g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, w, h); }
    // 体の明るさと大きさ: 光に溶ける → 変わった瞬間は真っ白 → 元の色へ
    let lum = 1 + 7*Math.pow(p, 3), sc = 1, op = 1;
    if(o.kind === 'rebirth'){ const g = cineSmooth(cineSeg(p, .30, .56)); sc = 1 - .92*g; op = p >= .56 ? 0 : 1; lum = 1 + 8*cineSeg(p, .12, .45); }
    else if(o.kind === 'hiden') lum = 1 + 1.6*Math.pow(p, 5);
    if(a >= 0){ const e = Math.exp(-a*4.5); op = 1; lum = 1 + (o.kind === 'hiden' ? 2.2 : 8)*e; sc = o.kind === 'hiden' ? 1 + .05*e : 1 - .35*Math.exp(-a*9) + .10*Math.exp(-a*3)*Math.sin(Math.min(1, a*4)*Math.PI); }
    host.style.filter = lum > 1.02 ? `brightness(${lum.toFixed(2)})` : ''; host.style.transform = `scale(${sc.toFixed(3)})`; host.style.opacity = op;
    if(cam) safeDraw(()=>{ C.evolve(gb, gf, { x:host.offsetLeft, y:host.offsetTop, w:host.offsetWidth, h:host.offsetHeight, full:{ w, h } }, q, cam, t, at, { kind:o.kind, color:EVO_COLOR[o.kind] }); });
  };
  evoRaf = requestAnimationFrame(frame);
  return true;
}
function evoStop(host){
  if(host && host !== evoHost) return;
  cancelAnimationFrame(evoRaf); evoRaf = 0;
  const h = evoHost; evoHost = null; if(!h) return;
  const st = h.parentNode; stageReturn(h);
  if(st){ st.querySelectorAll('.evo-layer, .evo-host').forEach(e=> e.remove()); const ov = st.closest('.is-cine'); if(ov) ov.classList.remove('is-cine'); }
}

/* =====================================================================
   昇格の演出(リザルト): 今の紋章に金のひびが走り、割れて、次の紋章が落ちてくる
   ・段位が上がったとき(big)は紋章ごと、区分だけのときは区分の札だけが割れる(短い)
   ・絵はキャンバス1枚。**時刻 t だけから描く**ので、途中で止めても・飛ばしても壊れない
   ・どこを押しても飛ばせる。1回目は新しい紋章まで進み、2回目で閉じる
   ===================================================================== */
const RANKUP_T = { big:{ crack:.55, burst:1.35, slam:1.62, end:4.3 }, div:{ crack:.20, burst:.55, slam:.72, end:2.1 } };
let rankUpRun = null;
function rankUpStop(){
  const r = rankUpRun; rankUpRun = null; if(!r) return;
  cancelAnimationFrame(r.raf);
  const st = document.getElementById('rankUpStage'); if(st){ st.className = 'hidden'; st.onclick = null; }
}
/* 割れ方: 当たった点(cx,cy)から広がる輪×放射の区切り。絵の1辺を1とした座標 */
function rankUpPieces(cx, cy){
  const N = 11, R = [0, .17, .36, .78], rnd = i=>{ const s = Math.sin(i*127.1 + 311.7)*43758.5453; return s - Math.floor(s); };
  const P = R.map((r, k)=> Array.from({ length:N }, (_, j)=>{ const a = (j + (k%2)*.5 + (rnd(k*31 + j) - .5)*.5)/N*Math.PI*2, q = r*(1 + (rnd(k*17 + j*3) - .5)*.35*(k < 3)); return [cx + Math.cos(a)*q, cy + Math.sin(a)*q]; }));
  const out = [], lines = [];
  for(let k=0;k<3;k++) for(let j=0;j<N;j++){
    const n = (j + 1)%N, q = k ? [P[k][j], P[k][n], P[k+1][n], P[k+1][j]] : [P[0][0], P[1][n], P[1][j]], c = q.reduce((s, p)=> [s[0] + p[0]/q.length, s[1] + p[1]/q.length], [0, 0]);
    out.push({ q, c, seed:rnd(k*97 + j*7), spin:(rnd(k*13 + j*29) - .5)*9, flip:3 + rnd(j*41 + k)*8 }); lines.push({ a:P[k][j], b:P[k+1][j], from:R[k], to:R[k+1] }); if(k && rnd(k*5 + j*11) > .35) lines.push({ a:P[k][j], b:P[k][n], from:R[k], to:R[k] + .12 });
  }
  return { out, lines };
}
/* r=addRankRp の返り値(before / after / promoted)。done=終わったら呼ぶ。絵が読めなければ false(呼んだ側が帯を続ける) */
function rankUpPlay(r, done){
  rankUpStop();
  const st = document.getElementById('rankUpStage'), cv = document.getElementById('rankUpCanvas'); if(!st || !cv) return false;
  const big = !!r.promoted, T = RANKUP_T[big ? 'big' : 'div'], layer = names=> names.map(n=>{ const im = new Image(); im.src = rankEmblemSrc(n); return im; });
  const la = rankEmblemLayers(r.before.id, { div:r.before.div }), lb = rankEmblemLayers(r.after.id, { div:r.after.div }), isDiv = n=> /^div/.test(n);
  // big: 全部が割れて全部が替わる / div: 札だけ
  const oldIm = layer(big ? la : la.filter(isDiv)), newIm = layer(big ? lb : lb.filter(isDiv)), stay = big ? [] : layer(lb.filter(n=> !isDiv(n)));
  const color = r.after.color, hit = big ? [.52, .46] : [.5, .865], pcs = rankUpPieces(hit[0], hit[1]), run = rankUpRun = { raf:0 }, g = cv.getContext('2d'), cx2 = document.createElement('canvas').getContext('2d');
  st.className = big ? 'is-big' : 'is-div'; st.style.setProperty('--rku-c', color);
  st.querySelector('.rku-label').textContent = big ? '段位アップ' : '昇格'; st.querySelector('.rku-name').textContent = r.after.label || r.after.name;
  // 一度に何段も届いたら、報酬は合計で見せる
  const rew = rewardParts(rewardSum((r.rewards || []).flatMap(x=> x.reward))); st.querySelector('.rku-reward').innerHTML = rew.length ? `<b>段位の報酬</b>${rew.map(x=> `<span>${x}</span>`).join('')}` : '';
  let t0 = performance.now(), named = false, seCrack = false, seSlam = false, late = 0;
  const close = ()=>{ if(rankUpRun !== run) return; rankUpStop(); if(done) done(); };
  st.onclick = ()=>{ const t = (performance.now() - t0)/1000; if(t < T.slam) t0 = performance.now() - T.slam*1000; else if(t > T.slam + .35) close(); };
  const all = [...oldIm, ...newIm, ...stay], se = n=>{ if(typeof playSe === 'function') playSe(n); };
  const frame = ()=>{
    if(rankUpRun !== run) return;
    if(typeof rsScreenHidden === 'function' && rsScreenHidden()){ rankUpStop(); return; }
    run.raf = requestAnimationFrame(frame);
    // 絵がそろうまで時計を進めない(1.5秒でそろわなければ、あるぶんで見せる)
    if(late < 90 && !all.every(i=> i.complete)){ late++; t0 = performance.now(); return; }
    const t = run.at !== undefined ? run.at : (performance.now() - t0)/1000, ok = i=> i.complete && i.naturalWidth;
    if(t > T.end){ close(); return; }
    if(!seCrack && t >= T.crack){ seCrack = true; se('iceCrack'); }
    if(!seSlam && t >= T.slam){ seSlam = true; se('jakiin'); if(big) se('fanfare'); }
    if(!named && t >= T.slam + .12){ named = true; st.classList.add('is-named'); }
    const q = Math.min(1.75, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w*q), H = Math.round(h*q);
    if(cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(q, 0, 0, q, 0, 0);
    const out = cineSeg(t, T.end - .3, T.end), inn = cineSeg(t, 0, .22), X = w/2, Y = h*(rew.length ? .345 : .40), S = h*(big ? (rew.length ? .60 : .66) : .58), a = t - T.slam, b = t - T.burst;
    g.globalAlpha = inn*(1 - out);
    const bg = g.createRadialGradient(X, Y, 0, X, Y, w*.6); bg.addColorStop(0, 'rgba(12,18,32,.90)'); bg.addColorStop(1, 'rgba(3,5,10,.97)'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const add = f=>{ g.save(); g.globalCompositeOperation = 'lighter'; f(); g.restore(); };
    const glow = (r, c, al)=> add(()=>{ const k = g.createRadialGradient(X, Y, 0, X, Y, r); k.addColorStop(0, c); k.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha *= al; g.fillStyle = k; g.fillRect(X - r, Y - r, r*2, r*2); });
    // 後ろの光の筋(新しい紋章が来てから)
    if(a > 0) add(()=>{ g.translate(X, Y); g.rotate(t*.22); const n = big ? 18 : 10, L = h*(big ? 1.05 : .7)*Math.min(1, a*5), k = g.createRadialGradient(0, 0, S*.2, 0, 0, L); k.addColorStop(0, color); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.globalAlpha *= big ? .42 : .26;
      for(let i=0;i<n;i++){ const z = i/n*Math.PI*2, d = .045 + .035*Math.sin(i*2.4 + t*1.3); g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(z - d)*L, Math.sin(z - d)*L); g.lineTo(Math.cos(z + d)*L, Math.sin(z + d)*L); g.fill(); } });
    const put = (ims, k = 1, dx = 0, dy = 0)=> ims.forEach(i=> ok(i) && g.drawImage(i, X - S*k/2 + dx, Y - S*k/2 + dy, S*k, S*k));
    const p = cineSeg(t, T.crack, T.burst), shake = p > 0 && b < 0 ? p*p*S*.022 : 0, sx = Math.sin(t*91)*shake, sy = Math.cos(t*77)*shake;
    if(stay.length){ const e = a > 0 ? Math.exp(-a*9)*.05 : 0; put(stay, 1 - e, sx*.5, sy*.5); }
    // 割れる前
    if(b < 0){
      const e = big ? 1 - Math.pow(1 - cineSeg(t, 0, .35), 3) : 1; put(oldIm, .8 + .2*e + p*.03, sx, sy);
      if(p > 0){ glow(S*.55, '#ffd27a', p*.5); add(()=>{ g.lineCap = 'round'; const m = big ? 1 : .62;
        for(const pass of [[S*.022, 'rgba(255,170,50,.35)'], [S*.007, '#fff1c4']]){ g.lineWidth = pass[0]*m; g.strokeStyle = pass[1]; g.beginPath(); for(const l of pcs.lines){ const f = clamp((p*(big ? .72 : .34) - l.from)/Math.max(.05, l.to - l.from), 0, 1); if(f <= 0) continue; const o = v=> [X - S/2 + v[0]*S + sx, Y - S/2 + v[1]*S + sy], A = o(l.a), B = o(l.b); g.moveTo(A[0], A[1]); g.lineTo(A[0] + (B[0] - A[0])*f, A[1] + (B[1] - A[1])*f); } g.stroke(); } }); }
    } else {
      // 破片。まわりながら(横幅をつぶして裏返りに見せる)飛び、落ちて消える
      const life = big ? 1.5 : .9, fade = 1 - cineSeg(b, life*.45, life);
      if(fade > 0) for(const s of pcs.out){ const v = [s.c[0] - hit[0], s.c[1] - hit[1]], d = Math.hypot(v[0], v[1]) || .01, sp = (1.1 + s.seed*1.6)*S*(big ? 1 : .55), k = 1 - Math.exp(-b*2.6), px = v[0]/d*sp*k*.62, py = v[1]/d*sp*k*.55 + b*b*S*.75 - b*S*.18, z = 1 + b*(s.seed*1.3);
        g.save(); g.globalAlpha *= fade; g.translate(X - S/2 + s.c[0]*S + px, Y - S/2 + s.c[1]*S + py); g.rotate(s.spin*b*.6); g.scale(z*Math.cos(b*s.flip), z); g.beginPath(); s.q.forEach((c, i)=> g[i ? 'lineTo' : 'moveTo']((c[0] - s.c[0])*S*1.01, (c[1] - s.c[1])*S*1.01)); g.closePath(); g.clip(); oldIm.forEach(i=> ok(i) && g.drawImage(i, -s.c[0]*S, -s.c[1]*S, S, S)); g.restore(); }
      glow(S*(big ? 1.5 : .8), '#fff2cf', Math.exp(-b*7)*.95);
    }
    // 次の紋章: 大きく奥から落ちてきて止まる。着いた瞬間は白く光る
    if(t >= T.slam - .16){ const f = cineSeg(t, T.slam - .16, T.slam), k = a < 0 ? 2.5 - 1.5*f*f : 1 + Math.exp(-a*8)*Math.sin(a*26)*.07; g.save(); if(a < 0) g.globalAlpha *= f; if(big) put(newIm, k); else { g.translate(X, Y + S*.365); g.scale(k, k); g.translate(-X, -Y - S*.365); put(newIm); } g.restore();
      if(a >= 0){ // 照り返しが左から右へ走る
        const u = cineSeg(a, .25, .95), c = cx2.canvas, z = Math.round(S*q); if(c.width !== z){ c.width = c.height = z; }
        const white = Math.exp(-a*6); if(white > .02 || (u > 0 && u < 1)){ cx2.globalCompositeOperation = 'source-over'; cx2.clearRect(0, 0, z, z); newIm.forEach(i=> ok(i) && cx2.drawImage(i, 0, 0, z, z)); cx2.globalCompositeOperation = 'source-in';
          if(white > .02) cx2.fillStyle = `rgba(255,250,235,${white.toFixed(3)})`; else { const o = (u*1.7 - .35)*z, k = cx2.createLinearGradient(o - z*.16, 0, o + z*.16, z*.18); k.addColorStop(0, 'rgba(255,255,255,0)'); k.addColorStop(.5, 'rgba(255,255,255,.75)'); k.addColorStop(1, 'rgba(255,255,255,0)'); cx2.fillStyle = k; } cx2.fillRect(0, 0, z, z); add(()=> g.drawImage(c, X - S/2, Y - S/2, S, S)); } } }
    if(a > 0) add(()=>{ // 衝撃の輪と火の粉
      for(let i=0;i<(big ? 2 : 1);i++){ const u = cineSeg(a, i*.09, .55 + i*.12); if(u > 0 && u < 1){ g.save(); g.globalAlpha *= (1 - u)*.9; g.strokeStyle = i ? '#fff' : color; g.lineWidth = S*.05*(1 - u) + 1; g.beginPath(); g.arc(X, Y, S*(.3 + (big ? 1.1 : .55)*(1 - Math.pow(1 - u, 3))), 0, 7); g.stroke(); g.restore(); } }
      const n = big ? 64 : 22; for(let i=0;i<n;i++){ const s = Math.sin(i*78.233)*43758.5453, r1 = s - Math.floor(s), r2 = (r1*97.3)%1, L = .8 + r2*(big ? 1.9 : .5), u = a/L; if(u >= 1) continue; const z = i*2.39996, d = S*(.35 + (.35 + r1*.9)*(1 - Math.exp(-a*3))*(big ? 1 : .55)), y = Y + Math.sin(z)*d*.8 + a*a*S*.12 - a*S*.1; g.globalAlpha = (1 - u)*(1 - out)*(.6 + .4*Math.sin(t*20 + i)); g.fillStyle = i%3 ? color : '#fff3cf'; const e = S*.011*(1 + r2); g.beginPath(); g.moveTo(X + Math.cos(z)*d, y - e*1.9); g.lineTo(X + Math.cos(z)*d + e, y); g.lineTo(X + Math.cos(z)*d, y + e*1.9); g.lineTo(X + Math.cos(z)*d - e, y); g.fill(); } });
  };
  run.raf = requestAnimationFrame(frame);
  return true;
}
