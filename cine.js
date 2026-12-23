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
