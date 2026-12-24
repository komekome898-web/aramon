/* =====================================================================
   レイドのボスの見せ方: 出現(試合の始まり) / 怒り(時間の経過) / 決着(討伐・時間切れ)

   ・**見た目だけ。** 当たり判定・技の間隔・勝敗には触らない。マルチのゲストも、同じ時計(introState / matchTime)と
     同じ知らせ(raidEnd)から自分で同じ物を出すので、通信は増やさない
   ・出現の時計は introState(召喚と同じ5秒。戦いの時間は減らない)、決着の時計は raidFin(ここ)。
     決着の間は matchFinishFreezeUntil で試合を止める(ui.js)
   ・カメラは cine.js と同じ約束: 描く1コマの間だけ動かし、cineCamRestore() が必ず戻す
   ・体の姿勢と光は mon3d_boss.js。ここは「いま何をしているか」を raidBoss3d() で渡すだけ
   ・闘技場の地面の光と氷柱(岩柱)は real3d_raid.js。強さは window.__aramonRaidArena で渡す
   ===================================================================== */
/* 出現(秒)。shot=足元から顔へ見上げる1枚目の終わり / roar=咆哮 / back〜end=肩越しの視点へ引く */
const RAID_OPEN_T = { shot:1.55, roar:1.75, title:1.95, back:3.45, end:4.85 };
/* 決着(秒)。land=地面へ倒れこむ / title=討伐の文字 / melt=光になって消えはじめる / win・lose=全体の長さ */
const RAID_FIN_T = { land:1.75, title:2.05, melt:3.7, win:5.6, lose:3.4 };
const RAID_RAGE_AT = [0.5, 1];        // 怒りの段(raidEscalation の値)。越えた瞬間に吠える
const RAID_ROAR_SEC = 1.7;
const RAID_LOW_HP = 0.25;             // 残り体力がこの割合を切ると、弱った姿になる
const RAID_MOTES = 46;
const RAID_PITCH_UP = 0.12;           // 始まりの視点を少し上げる(巨体の顔が上の体力バーに隠れないように)

let raidFin = null;                   // 決着の演出中だけ入る { defeated, died, t0, boss, x, y, z, from, melted, done }
let raidRage = { stage:0, roarAt:-99 };
const raidNow = ()=> performance.now()/1000;

function raidCineReset(){
  raidFin = null; raidRage = { stage:0, roarAt:-99 };
  document.body.classList.remove('cine-raid', 'cine-raid-lose');
}
// 自分をボスの方へ向けて始める
function raidFaceBoss(boss){
  if(!player || !boss) return;
  camState.yaw = angTo(player, boss); player.facingAngle = camState.yaw;
  camState.pitch -= RAID_PITCH_UP;
}
// 3Dの地面へ渡す闘技場の中身(real3d_raid.js)
function raidArenaSpec(){
  return { x:WORLD.w/2, y:Math.max(WORLD.h*RAID_BOSS_YR, raidBossMinY()), glow:raidGlowColor(), ice:!!(currentMap && currentMap.mountainStyle === 'snow') };
}
const raidOpenElapsed = ()=> game.raid && introState.active ? introState.duration - introState.timer : -1;
const raidFinaleOn = ()=> !!raidFin;
const raidFallingBoss = (e)=> !!raidFin && raidFin.boss === e && !raidFin.melted;
const raidGlowColor = ()=> ((RAID_ED.map || {}).glow) || '#ff7a2e';
// 咆哮からの秒数(鳴いていなければ -1)。出現・怒り・時間切れの勝ち鬨で共通
function raidRoarElapsed(){
  const o = raidOpenElapsed();
  if(o >= 0) return o >= RAID_OPEN_T.roar ? o - RAID_OPEN_T.roar : -1;
  if(raidFin) return !raidFin.defeated && raidNow() - raidFin.t0 > 0.5 ? raidNow() - raidFin.t0 - 0.5 : -1;
  const t = raidNow() - raidRage.roarAt;
  return t < RAID_ROAR_SEC ? t : -1;
}

function raidOpenSounds(t){
  if(!introState.chupiinPlayed && t >= 0.15){ introState.chupiinPlayed = true; playSe('godRising'); }
  if(!introState.impactDone && t >= RAID_OPEN_T.roar){ introState.impactDone = true; playSe('fireRoar'); }
}
// 時間が経って怒りの段を越えたら、技の合間に吠える。描画から呼ぶのでゲストでも同じに起きる
function raidRageUpdate(){
  if(!game.raid || introState.active || raidFin || !raidBossEntity()) return;
  const esc = raidEscalation(matchTime), st = RAID_RAGE_AT.filter(v=> esc >= v).length;
  if(st <= raidRage.stage || raidState.pending) return;
  raidRage.stage = st; raidRage.roarAt = raidNow();
  playSe('fireRoar');
  pushToast(st >= RAID_RAGE_AT.length ? `☠ ${RAID_BOSS.name}が怒り狂っている！` : `🔥 ${RAID_BOSS.name}が怒りだした！`);
}

/* 立体のボスへ渡す「いま何をしているか」(探検の exploreBoss3d と同じ形) */
function raidBoss3d(e){
  const now = raidNow(), pd = raidState.pending, roar = raidRoarElapsed();
  const b = { state:'', t:0, left:9, k:0, w:0, side:1, clock:now%1000, floor:-1e6, broken:false, grey:0, weak:0, flash:0.18, pulse:0, color:raidGlowColor(),
              rage: raidRage.stage/RAID_RAGE_AT.length,
              low: e.hp <= e.maxHp*RAID_LOW_HP, raidBroken: raidRage.stage >= RAID_RAGE_AT.length };   // 弱った姿と欠け。使うのは mon3d_boss.js の表に wear / raidCut があるボスだけ
  if(raidFin && raidFin.defeated){
    const t = now - raidFin.t0;
    b.state = 'dying'; b.t = t*0.84/RAID_FIN_T.land; b.rage = 0; b.grey = 0.75*cineSeg(t, RAID_FIN_T.land - 0.3, RAID_FIN_T.land + 1.2); b.floor = (e.z||0) - e.radius*0.05;
    return b;
  }
  if(roar >= 0 && roar < RAID_ROAR_SEC){ b.state = 'roar'; b.t = roar; b.left = RAID_ROAR_SEC - roar; b.pulse = 0.5*Math.exp(-roar*2); return b; }
  if(pd && pd.move && !raidFin){
    const tele = Math.max(0.05, raidTelegraphTime(pd.move));
    b.state = 'windup'; b.k = clamp(1 - (pd.fireAt - matchTime)/tele, 0, 1); b.color = pd.move.color || b.color;
    b.pulse = (0.05 + 0.25*b.k)*(0.55 + 0.45*Math.sin(matchTime*(8 + 22*b.k)));
  }
  return b;
}

/* ---- カメラ ---- off=ボスの正面からの角度 / dist・z・look=ボスの背の何倍か / k=ふだんの視点へ戻った割合 */
function raidCamPose(){
  let t = raidOpenElapsed();
  if(t >= 0){
    const b = raidBossEntity(); if(!b) return null;
    if(t < RAID_OPEN_T.shot){ const q = cineSmooth(t/RAID_OPEN_T.shot); return { b, off:-0.75 + 0.25*q, dist:1.0 + 0.10*q, z:0.10 + 0.10*q, look:0.22 + 0.62*q, k:0, shake:0 }; }
    const q = cineSmooth(cineSeg(t, RAID_OPEN_T.shot, RAID_OPEN_T.back + 0.4)), r = t - RAID_OPEN_T.roar;
    return { b, off:0.42 - 0.34*q, dist:1.75 - 0.12*q, z:0.16, look:0.60, k:cineSmooth(cineSeg(t, RAID_OPEN_T.back, RAID_OPEN_T.end)), shake: r > 0 ? 0.35*Math.exp(-r*1.6) : 0 };
  }
  if(!raidFin) return null;
  t = raidNow() - raidFin.t0;
  const b = raidFin, h = raidFin.h;
  if(!raidFin.defeated){ const q = cineSmooth(cineSeg(t, 0, RAID_FIN_T.lose)), r = t - 0.5; return { b, h, off:-0.35 + 0.2*q, dist:1.9 - 0.25*q, z:0.14, look:0.56, k:0, shake: r > 0 ? 0.3*Math.exp(-r*1.8) : 0 }; }
  const q = cineSmooth(cineSeg(t, 0, RAID_FIN_T.melt + 0.8)), r = t - RAID_FIN_T.land;
  return { b, h, off:0.55 - 0.75*q, dist:1.75 + 0.55*q, z:0.20 + 0.22*q, look:0.58 - 0.34*cineSmooth(cineSeg(t, 0.6, RAID_FIN_T.land + 0.3)), k:0, shake: r > 0 ? 0.6*Math.exp(-r*4) : 0 };
}
function raidCamApply(){
  const c = game.raid && player ? raidCamPose() : null, on = !!c && c.k < 0.8;
  const cl = document.body.classList;
  if(cl.contains('cine-raid') !== on) cl.toggle('cine-raid', on);
  if(!c) return false;
  if(c.k >= 1) return true;
  cineSaved = { x:camPos.x, y:camPos.y, z:camPos.z, yaw:camState.yaw, pitch:camState.pitch };
  const b = c.b, h = c.h || cineBodyH(b), P = raidFin && b === raidFin ? raidFin.from : player;
  const front = Math.atan2(P.y - b.y, P.x - b.x), a = front + c.off, d = Math.max(h*0.8, Math.min(h*c.dist, raycastObstacleDistance(b.x, b.y, a, h*c.dist + 20) - 14)), k = c.k;
  const x = b.x + Math.cos(a)*d, y = b.y + Math.sin(a)*d, z = Math.max((b.z||0) + h*c.z, groundZAt(x, y) + 14);
  camPos.x = lerp(x, cineSaved.x, k); camPos.y = lerp(y, cineSaved.y, k);
  camPos.z = Math.max(lerp(z, cineSaved.z, k), groundZAt(camPos.x, camPos.y) + 14);
  const yaw = a + Math.PI, look = -Math.atan2((b.z||0) + h*c.look - z, d);
  camState.yaw = yaw + angleDiff(cineSaved.yaw, yaw)*k; camState.pitch = lerp(look, cineSaved.pitch, k);
  if(c.shake > 0.01){ const s = c.shake*h*0.03*(1 - k), w = performance.now()*0.06; camPos.z += Math.sin(w*1.7)*s; camPos.x -= Math.sin(camState.yaw)*Math.sin(w)*s; camPos.y += Math.cos(camState.yaw)*Math.sin(w)*s; }
  return true;
}

/* ---- 決着 ---- 記録は呼ぶ前に済ませておくこと(演出の途中で閉じられても残るように) */
function raidFinaleStart(defeated, done){
  const boss = entities.find(e=> e.isRaidBoss);
  if(!boss || !player || !window.__aramonMon3D){ done(); return; }
  const sec = defeated ? RAID_FIN_T.win : RAID_FIN_T.lose;
  raidFin = { defeated:!!defeated, died:!player.alive, t0:raidNow(), boss, x:boss.x, y:boss.y, z:boss.z||0, h:cineBodyH(boss), from:{ x:camPos.x, y:camPos.y }, melted:false };
  matchFinishFreezeUntil = performance.now() + sec*1000 + 300;
  if(typeof closeDownChoiceIfOpen === 'function') closeDownChoiceIfOpen();
  if(typeof setAutoRun === 'function') setAutoRun(false);
  { const sb = document.getElementById('spectateBar'); if(sb) sb.classList.add('hidden'); }
  areaEffects.length = 0; projectiles.length = 0; pendingAoeCasts.length = 0; raidState.pending = null; raidState.marks = [];   // 止まった技が空中に残らないように
  document.body.classList.toggle('cine-raid-lose', !defeated);
  bgmSetTrack(null);
  playSe(defeated ? 'godRising' : 'fireRoar');
  if(defeated) setTimeout(()=>{ if(raidFin) playSe('fireRoar'); }, RAID_FIN_T.land*1000);
  // 待ちのタイマーは試合の決着と同じ物を使う(次の試合を始めると resetMatchFinishAnim が消す)
  matchFinishTimer = setTimeout(()=>{ matchFinishTimer = 0; raidCineReset(); resetMatchFinishAnim(); done(); }, sec*1000);
}

/* ---- 描き足す光 ---- モンスターを描いた後に呼ばれる */
const raidH1 = (n)=>{ const q = Math.sin(n*12.9898 + 4.1)*43758.5453; return q - Math.floor(q); };
function raidGroundRing(x, y, r, color, width, alpha){
  const pts = groundCirclePoints(x, y, r, 48);
  if(!pts || pts.length < 40) return;                 // カメラの足元をまたぐ輪は形が崩れるので出さない
  ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round';
  ctx.beginPath(); pts.forEach((p, i)=> i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
}
function drawRaidFx(){
  raidRageUpdate();
  const b = raidFin || raidBossEntity(); if(!b) return;
  const now = raidNow(), col = raidGlowColor(), R = RAID_BOSS.radius, open = raidOpenElapsed(), roar = raidRoarElapsed();
  const hot = raidRage.stage/RAID_RAGE_AT.length, fin = raidFin && raidFin.defeated ? now - raidFin.t0 : -1;
  window.__aramonRaidArena = { rage:hot, roar: roar >= 0 ? Math.exp(-roar*1.8) : 0, 
    off: fin >= 0 ? cineSeg(fin, 1, RAID_FIN_T.melt) : raidState.pending ? 0.6 : 0 };   // 技の予告中は暗くして、光る範囲を読みやすくする
  if(raidFin && !raidFin.boss._raidMelt && fin >= RAID_FIN_T.melt){
    raidFin.boss._raidMelt = true;
    startFallen(raidFin.boss, performance.now()/1000);    // 光の粒になって昇る(render.js の倒れた姿と同じ物)
    raidFin.melted = true;
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // 咆哮・地響きの輪
  const ring = (t, c)=>{ if(t < 0 || t > 1.3) return; for(let i=0;i<3;i++){ const q = cineSeg(t - i*0.12, 0, 1.1); if(q > 0 && q < 1) raidGroundRing(b.x, b.y, R*(0.7 + 4.6*(1 - Math.pow(1 - q, 2.2))), c, 10*(1 - q) + 1.5, (1 - q)*0.75); } };
  ring(roar, col); if(fin >= 0) ring(fin - RAID_FIN_T.land, '#e8f4ff');
  // まわりを昇る光(氷の粒・火の粉)。怒るほど増えて速くなり、倒すと止まる
  const n = Math.round((fin >= 0 ? RAID_MOTES : open >= 0 ? RAID_MOTES : 16 + (RAID_MOTES - 16)*hot)*(renderHeavyLoad && open < 0 && fin < 0 ? 0.5 : 1)), img = lootGlow(hot >= 1 && fin < 0 ? '#ff5a3a' : col);
  const amp = fin >= 0 ? cineSeg(fin, RAID_FIN_T.land, RAID_FIN_T.land + 0.5)*1.0 : 0.85;
  for(let i=0;i<n && amp > 0.02;i++){
    const p = (now*(0.16 + 0.20*raidH1(i) + 0.15*hot) + raidH1(i + 60))%1, a = raidH1(i + 7)*6.283 + now*0.12, r = R*(0.7 + 2.0*raidH1(i + 21));
    const x = b.x + Math.cos(a)*r, y = b.y + Math.sin(a)*r, s = project(x, y, (b.z||0) + R*3.4*p); if(!s) continue;
    const q = Math.min(26, R*(0.05 + 0.06*raidH1(i + 33))*s.scale); ctx.globalAlpha = amp*Math.sin(p*Math.PI);
    ctx.drawImage(img, 0, 0, 64, 64, s.x - q, s.y - q, q*2, q*2); ctx.drawImage(img, 0, 0, 64, 64, s.x - q*0.4, s.y - q*0.4, q*0.8, q*0.8);
  }
  ctx.restore();
  if(open < 0 && !raidFin && roar >= 0) drawEdgeVignette('255,70,30', 0.34*Math.exp(-roar*1.6));
  if(fin >= 0 && fin < 0.5){ ctx.save(); ctx.globalAlpha = 0.85*(1 - fin/0.5); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, viewW, viewH); ctx.restore(); }   // とどめの閃光
}

/* ---- 文字 ---- 上下の黒帯・名前・討伐 */
function drawRaidTitle(){
  const o = raidOpenElapsed(); if(o < 0 && !raidFin) return;
  const S = viewH/390, col = raidGlowColor(), J = "'Russo One','Rajdhani','Hiragino Sans',sans-serif";
  const out = o >= 0 ? cineSmooth(cineSeg(o, RAID_OPEN_T.back, RAID_OPEN_T.back + 0.6)) : 0, bar = viewH*0.085*cineSmooth(cineSeg(o >= 0 ? o : raidNow() - raidFin.t0, 0, 0.3))*(1 - out);
  ctx.save();
  if(o >= 0 && o < 0.45){ ctx.globalAlpha = 1 - o/0.45; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, viewH); ctx.globalAlpha = 1; }   // 暗転から開く
  if(o >= 0){ const c = Math.abs(o - RAID_OPEN_T.shot); if(c < 0.12){ ctx.globalAlpha = 1 - c/0.12; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, viewH); ctx.globalAlpha = 1; } }
  if(bar > 0.5){ ctx.fillStyle = '#000'; ctx.fillRect(0, 0, viewW, bar); ctx.fillRect(0, viewH - bar, viewW, bar); }
  const words = (small, big, t, y, c)=>{
    const q = cineSmooth(cineSeg(t, 0, 0.35)), a = q*(1 - out); if(a <= 0.01) return;
    ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.font = `bold ${Math.round(46*S)}px ${J}`; const w = Math.max(viewW*0.34, ctx.measureText(big).width*0.62 + 60*S);
    const g = ctx.createLinearGradient(viewW/2 - w, 0, viewW/2 + w, 0); g.addColorStop(0, 'rgba(3,5,9,0)'); g.addColorStop(0.5, 'rgba(3,5,9,0.72)'); g.addColorStop(1, 'rgba(3,5,9,0)');
    ctx.fillStyle = g; ctx.fillRect(viewW/2 - w, y - 50*S, w*2, 86*S);
    const l = ctx.createLinearGradient(viewW/2 - w, 0, viewW/2 + w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, c); l.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = l; ctx.fillRect(viewW/2 - w*q, y - 51*S, w*2*q, 2*S); ctx.fillRect(viewW/2 - w*q, y + 35*S, w*2*q, 2*S);
    ctx.fillStyle = '#fff'; ctx.shadowColor = c; ctx.shadowBlur = 18*S; const k = 1 + 0.35*(1 - q);
    ctx.save(); ctx.translate(viewW/2, y); ctx.scale(k, k); ctx.fillText(big, 0, 0); ctx.restore();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(226,234,245,0.9)'; ctx.font = `700 ${Math.round(14*S)}px 'Rajdhani','Hiragino Sans',sans-serif`; ctx.fillText(small, viewW/2, y + 24*S);
  };
  if(o >= 0) words(`レイドバトル ${RAID_ED.label || ''}`.trim(), RAID_BOSS.name, o - RAID_OPEN_T.title, viewH*0.78, col);
  else {
    const t = raidNow() - raidFin.t0;
    if(raidFin.defeated) words(`${RAID_BOSS.name}を倒した　${fmtTime(matchTime)}`, '討伐成功', t - RAID_FIN_T.title, viewH*0.78, '#ffd76a');
    else words(`${RAID_BOSS.name}の残り体力 ${Math.max(1, Math.round(100*raidFin.boss.hp/raidFin.boss.maxHp))}%`, raidFin.died ? '力尽きた' : '時間切れ', t - 0.9, viewH*0.78, '#ff6a5a');
  }
  ctx.restore();
}
