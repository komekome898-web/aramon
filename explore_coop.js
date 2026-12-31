/* =====================================================================
   探検モードの協力(最大3人)― 誰を狙うか・敵の状態の配信・力尽きと帰還の数え方
   ・**ひとりの探検は今までのまま。** 分岐の入口は game.exploreCoop 1つ(exploreIsGuest / exploreIsHunter /
     exploreHunters / exploreTargetFor がひとりのときは必ず「自分だけ」を返す)
   ・同期は他のマルチと同じホスト権威型(network.js)。位置・HPは authState、範囲攻撃は発射イベントで届く。
     このファイルが足すのは次の3つ
       authState … 1体ごとの xw(野生)/ xb(ボス)/ xf(力尽きてからの秒数)/ xe(着けている装備)と、全体の ex
       input     … xe(自分の装備)と xi(拾って使った品の番号と名前。取りこぼさないよう直近の数件を毎回送る)
       events    … exploreFaint(力尽きた)/ exploreEnd(終わり)
   ・時刻は必ず「あと何秒/何秒前」で送る(ホストとゲストの matchTime はずれる)
   ・**素材と補給箱の中身は人ごとに別々**(各端末が自分の分を抽選して自分で拾う)。取り合いにならず、配信も要らない。
     共有するのは「箱が開いたこと」「敵」「力尽きた回数」「帰還の進み」だけ
   ・人数で敵の体力を増やす(data.js の EXPLORE_COOP_HP)
   ・時間を遅くする演出(討伐・力尽き・狙撃の止め)は協力では使わない(人ごとに時計がずれるため)
   ===================================================================== */
function exploreIsGuest(){ return !!(game.explore && game.exploreCoop && !netState.isHost); }
function exploreIsHunter(e){ return !!e && !!(e.isPlayer || e.isRemoteHuman); }
// 探検している人(通信が切れている人・力尽きて運ばれている途中の人は除く)
function exploreHunters(){
  if(!game.exploreCoop) return (player && player.alive) ? [player] : [];
  return entities.filter(e=> exploreIsHunter(e) && e.alive && !e.exGone);
}
// いちばん近い人までの距離(敵を眠らせる・湧き直すの判定)
function exploreHunterDist(x, y){
  if(!game.exploreCoop) return player ? Math.hypot(x - player.x, y - player.y) : 0;
  let d = Infinity;
  for(const h of exploreHunters()) d = Math.min(d, Math.hypot(x - h.x, y - h.y));
  return d;
}
/* 敵 m が相手にする人。協力ではいちばん近い人。ただし今の相手からは、はっきり近い人が
   現れるまで離れない(毎フレーム相手が入れ替わって首を振らないように) */
function exploreTargetFor(m){
  if(!game.exploreCoop) return player;
  const all = exploreHunters();
  const ok = all.filter(h=> !(h.exploreInvulnUntil > matchTime) && !h.exploreAsleep);
  const list = ok.length ? ok : all;
  let best = null, bd = Infinity;
  for(const h of list){ const d = dist(m, h); if(d < bd){ bd = d; best = h; } }
  const cur = list.find(h=> h.id === m.exTargetId);
  if(cur && dist(m, cur) < bd*EXPLORE_COOP_STICKY + 160) return cur;
  if(best) m.exTargetId = best.id;
  return best || player;
}
// 大技の相手。ときどき別の仲間へ向き直る(1人だけが狙われ続けない)
function exploreCoopAttackTarget(b, p){
  if(!game.exploreCoop || Math.random() > EXPLORE_COOP_SWITCH) return p;
  const others = exploreHunters().filter(h=> h !== p && !(h.exploreInvulnUntil > matchTime) && !h.exploreAsleep && dist(b, h) < 1700);
  if(!others.length) return p;
  const t = others[Math.floor(Math.random()*others.length)];
  b.exTargetId = t.id;
  return t;
}
// 視点を動かす演出・大きい札を自分の画面に出すか(協力で遠くにいる人の操作を奪わない)
function exploreNearForShow(b){ return !game.exploreCoop || !!(player && dist(b, player) < EXPLORE_COOP_SHOW_RANGE); }

/* ===== 試合の組み立て(network.js の beginMultiplayerMatchInner から) ===== */
/* フィールド・ボス・野生・補給箱を作る。ホスト(pack なし)は抽選して配る中身を返す。
   ゲストは pack のとおりに同じ番号・同じ場所で並べる(抽選し直さない)。
   フィールドは決まった種から作るので、全員が同じ物を自分で作れる */
function exploreCoopBuild(pack, count){
  game.explore = true; game.exploreCoop = true;
  exploreDisableZone();
  if(typeof window.exploreGenWorld==='function') window.exploreGenWorld();
  exploreSetupCamp();
  nextId = EXPLORE_COOP_ID_BASE;   // 1〜3番は人が使う
  const hpK = EXPLORE_COOP_HP[clamp(count, 1, EXPLORE_COOP_HP.length) - 1];
  exploreQuestBegin(pack ? pack.q : exploreHuntPick);
  if(exploreState.quest) exploreState.quest.men = count;
  exploreSpawnBosses();
  if(pack){
    exploreState.bosses.forEach((rec, i)=>{
      const p = pack.b[i], b = getEntity(rec.id);
      if(!p || !b) return;
      b.id = rec.id = p[0];
      b.x = b.exNestX = rec.nestX = p[1]; b.y = b.exNestY = rec.nestY = p[2]; b.z = baseTerrainHeightAt(b.x, b.y);
    });
    for(const p of pack.w){
      const reg = EXPLORE_REGIONS[p[2]], home = { x:p[3], y:p[4] };
      const e = exploreMakeWild(p[1], reg, { x:p[5], y:p[6] }, !!p[7], p[8]);
      e.id = p[0]; e.homeX = home.x; e.homeY = home.y;
      entities.push(e);
      exploreState.wild.push({ id:e.id, region:reg.id, element:p[1], homeX:home.x, homeY:home.y, respawnAt:0, dropped:false, pack:p[8], leader:!!p[7] });
    }
    exploreState.crates = pack.c.map(p=>({ id:p[0], x:p[1], y:p[2], z:baseTerrainHeightAt(p[1], p[2]), angle:p[3],
      region:p[4] < 0 ? null : EXPLORE_REGIONS[p[4]].id, danger:p[5], rarity:p[6], opened:false, openedAt:0, hold:0 }));
    nextId = pack.n + 1000;        // 手元で作る品の番号がホストの番号と重ならないように
    exploreCoopGroundLoot();
  } else {
    exploreSpawnWild();
    exploreCoopGroundLoot();
    exploreSpawnCrates();
  }
  for(const e of entities) if(e.isExploreWild || e.isExploreBoss){ e.maxHp = Math.round(e.maxHp*(e.isExploreBoss ? hpK.boss : hpK.wild)); e.hp = e.maxHp; }
  exploreState.endsAt = exploreQuestLimit();
  if(pack) return pack;
  const R = Math.round, regIdx = (id)=> EXPLORE_REGIONS.findIndex(r=> r.id === id);
  // 座標は丸めて配り、ホスト自身も同じ値に丸める(持ち場の中心が端末でずれない)
  return {
    n: nextId, q: exploreState.quest ? exploreState.quest.q.spec || exploreState.quest.q.id : null,
    b: exploreState.bosses.map(r=>{ r.nestX = R(r.nestX); r.nestY = R(r.nestY); return [r.id, r.nestX, r.nestY]; }),
    w: exploreState.wild.map(w=>{ const e = getEntity(w.id); return [w.id, w.element, regIdx(w.region), R(w.homeX), R(w.homeY), R(e.x), R(e.y), w.leader ? 1 : 0, w.pack]; }),
    c: exploreState.crates.map(c=> [c.id, R(c.x), R(c.y), R(c.angle*100)/100, regIdx(c.region), c.danger, c.rarity]),
  };
}
// 地面に置く小さな品(人ごとに別々。exploreSpawnLoot の箱以外の部分)
function exploreCoopGroundLoot(){
  const c = exploreState.camp;
  exploreScatterGroundLoot(EXPLORE_CAMP_LOOT_COUNT, c.x, c.y, c.r*1.6, null);
  for(const reg of EXPLORE_REGIONS){
    const rc = exploreRegionCircle(reg);
    exploreScatterGroundLoot(EXPLORE_REGION_LOOT_COUNT, rc.x, rc.y, rc.r*0.9, reg.id);
  }
}
// 出発地点(キャンプの出発点に横並び)
function exploreCoopSpawnPoints(n){
  const sp = exploreState.spawn, a = angTo(sp, exploreState.beacon) + Math.PI/2;
  return Array.from({ length:n }, (_, i)=>{
    const o = (i - (n - 1)/2)*EXPLORE_COOP_SPAWN_GAP;
    return clearObstaclePoint(sp.x + Math.cos(a)*o, sp.y + Math.sin(a)*o, 30);
  });
}
// 人が揃ったあと(装備・技・向き・小隊)
function exploreCoopReady(){
  for(const e of entities) if(exploreIsHunter(e)){ e.moveTierUnlocked = 3; e.moveTierSelected = 1; }
  assignTeams(EXPLORE_COOP_SIZE);   // 敵には付かない(combat.js)。仲間のHPの表示・同士討ち無し・ピンが使える
  exploreApplyGear(player);
  exploreCoopNet.items = []; exploreCoopNet.itemSeq = 0; exploreCoopNet.holdUntil = 0;
  camState.yaw = angTo(exploreState.spawn, exploreState.beacon);
  player.facingAngle = camState.yaw;
}
// 画面を探検の姿にして出発の札を出す(召喚の演出の代わり)
function exploreCoopStartShow(){
  game.tipTimer = 0;          // 操作の案内の帯は探検では出さない(exploreStart と同じ)
  applyFxGlLayer(true);
  document.getElementById('hud').classList.add('explore-mode');
  document.getElementById('exploreHud').classList.remove('hidden');
  if(typeof applyHudLayout==='function') applyHudLayout();
  exploreHudStart();
  bgmSetTrack('explore');
  exploreIntroStart();
}

/* ===== 毎フレーム(updateExplore の先頭) ===== */
const EXPLORE_COOP_HOLD_SEC = 0.6;
const exploreCoopNet = { items:[], itemSeq:0, holdUntil:0 };
function exploreCoopTick(dt){
  // ボス戦の音楽・HUDは「自分の近くで戦っているボス」だけにする
  const f = exploreFocusBoss();
  exploreState.engagedBossId = f ? f.id : null;
  if(exploreIsGuest()){
    for(const w of exploreState.wild){
      const e = getEntity(w.id);
      if(!e || !e.alive || e.exLastX == null) continue;
      const dx = e.x - e.exLastX, dy = e.y - e.exLastY, L = Math.hypot(dx, dy);
      if(L > 0.5){ e.lastMoveX = dx/L; e.lastMoveY = dy/L; }   // 逃げる姿勢の傾きと土煙の向き
    }
    return;
  }
  const T = exploreFaintTimes(), here = netState.humanPlayers || {};
  for(const e of entities){
    if(!e.isRemoteHuman) continue;
    // 通信が切れた人は数に入れない(戻ってきたら元どおり)
    const on = !!here[e.netPlayerId];
    if(on) e.exSeenAt = matchTime;
    const gone = matchTime - (e.exSeenAt || 0) > EXPLORE_COOP_GONE_SEC;
    if(gone !== !!e.exGone){
      e.exGone = gone;
      pushToast(gone ? `📡 ${displayNameFor(e)}の通信が切れました` : `📡 ${displayNameFor(e)}が戻りました`);
    }
    // 切れている人と、まだ読み込み中で動けない人は襲わせない
    if(gone || e.netAckInputSeq == null) e.exploreInvulnUntil = matchTime + EXPLORE_INTRO_SEC + 1;
    // 仲間を運ぶ(自分の分は札の演出が運ぶ)
    if(e.exFaintAt != null && matchTime - e.exFaintAt >= T.black0) exploreFaintRespawn(e);
  }
}
// 仲間の倒れ具合(explorePlayerFaintState と同じ形)
function exploreMateFaintState(e){
  if(e.exFaintAt == null) return null;
  const age = matchTime - e.exFaintAt, S = EXPLORE_FAINT_SEQ;
  if(age < S.fall) return { phase:'fall', u:clamp(age / S.fall, 0, 1), sign:1 };
  return { phase:'down', u:1, sign:1 };
}

/* ===== 力尽き・帰還・終わり ===== */
// ホスト: 誰かが力尽きた(回数は全員の合計)
function exploreCoopFaint(p, killer){
  if(exploreIsGuest() || p.exFaintAt != null) return;
  const n = exploreState.faints + 1;
  const S = EXPLORE_FAINT_SEQ;
  p.hp = 1;
  p.exploreInvulnUntil = matchTime + S.fall + S.card + S.fadeOut + S.black + EXPLORE_RESPAWN_INVULN_SEC;
  const who = (killer && killer !== p) ? displayNameFor(killer) : null;
  const text = `${displayNameFor(p)} は力尽きた${who ? `（${who}）` : ''}`;
  window.__aramonPushEvent(netState.roomId, { kind:'exploreFaint', ent:p.id, n, text, ts:Date.now() });
  exploreCoopShowFaint(p, n, text);
  if(n >= exploreMaxFaints()) exploreFinish('faint');
}
// 全員の画面: 力尽きたことを出す
function exploreCoopShowFaint(p, n, text){
  exploreState.faints = n;
  exploreState.hudSig = '';
  pushKillFeed(text);
  spawnDeath(p.x, p.y, p.z, ELEMENTS[p.element].color);
  p.exFaintAt = matchTime;
  p.exploreAsleep = true;
  if(p === player){
    p.hp = Math.min(p.hp, 1);
    if(n < exploreMaxFaints()) exploreFaintStart();
    playSe('sad');
  } else pushToast(`💫 仲間が力尽きました（合計${n}/${exploreMaxFaints()}回）`);
}
/* 帰還ビーコン。全員が輪に入ると普段の速さ、半分より多ければゆっくり進む(1人が動けなくても帰れる)。
   進みはホストが決めて配る。帰還すれば輪の外の仲間も全部持ち帰れる */
function exploreCoopBeacon(dt){
  const b = exploreState.beacon, st = exploreState;
  const inside = matchTime >= EXPLORE_BEACON_ARM_SEC && dist(player, b) < b.r;
  if(inside && !st.beaconInside) pushToast(`🛰️ 帰還ビーコン：全員が輪に入ると${EXPLORE_BEACON_HOLD_SEC}秒で帰還します`);
  st.beaconInside = inside;
  if(exploreIsGuest()) return;
  const hs = exploreHunters();
  const n = matchTime >= EXPLORE_BEACON_ARM_SEC ? hs.filter(h=> !h.exploreAsleep && dist(h, b) < b.r).length : 0;
  st.coopIn = n; st.coopAll = hs.length;
  if(n > 0 && n*2 > hs.length){
    st.beaconHold += dt*(n === hs.length ? 1 : EXPLORE_COOP_PART_RETURN);
    if(st.beaconHold >= EXPLORE_BEACON_HOLD_SEC) exploreFinish('return');
  } else st.beaconHold = Math.max(0, st.beaconHold - dt*2);
}
// 終わるとき(exploreFinish から)。ホストが終わりを決めたら全員へ配る
function exploreCoopAnnounceEnd(reason){
  if(!netState.isHost || !netState.roomId) return;
  window.__aramonPublishAuthState(netState.roomId, buildAuthStatePayload()).catch(()=>{});
  window.__aramonPushEvent(netState.roomId, { kind:'exploreEnd', reason: reason === 'abandon' ? 'hostleft' : reason, ts:Date.now() });
}
function exploreCoopLeaveRoom(){
  const rid = netState.roomId;
  matchBeginning = false; netState.matchStarting = false; netState.mode = 'solo';
  netState.roomId = null; netState.isHost = false; netState.humanPlayers = {}; netState.hostId = null;
  if(rid && window.__aramonLeaveRoom) window.__aramonLeaveRoom(rid).catch(()=>{});
}
// 部屋のイベント(network.js の handleRoomEvent から)
function exploreCoopEvent(evt){
  if(!game.exploreCoop || netState.isHost || game.over) return;
  if(evt.kind === 'exploreFaint'){
    const p = getEntity(evt.ent);
    if(p) exploreCoopShowFaint(p, evt.n, evt.text);
  } else if(evt.kind === 'exploreDodge'){
    const p = getEntity(evt.ent);
    if(p){ if(evt.just) p.exJustUntil = matchTime + EXPLORE_DODGE.buffSec; exploreDodgeShow(p, !!evt.just); }
  } else if(evt.kind === 'exploreEnd') exploreFinish(evt.reason);
  else if(evt.kind === 'kill'){
    const v = getEntity(evt.victimId);
    if(v && v.isExploreWild) exploreWildLoot(v, evt.killerId);
  }
}

/* ===== 入力に載せる物(ゲスト→ホスト) ===== */
function exploreCoopInput(){
  if(!game.exploreCoop) return null;
  const g = player && player.exploreGear;
  const R = exploreState.quest && exploreState.quest.run;
  return { xv: R && R.choice ? [R.i, R.choice] : null, xe: (g && Object.keys(g.equip).length) ? g.equip : null, xl: g ? exploreGearWornOf(g, g.lv) : null, xj: g ? exploreGearWornOf(g, g.jw) : null, xg: exploreState.quest ? exploreQuestOwnCount() : null, xi: exploreCoopNet.items };
}
// 着けている装備のぶんだけ抜き出す(段・珠)
function exploreGearWornOf(g, map){ const o = {}; for(const s in g.equip){ const k = g.equip[s]; if(map && map[k]) o[k] = map[k]; } return o; }
function exploreCoopReportItem(key){
  const N = exploreCoopNet;
  N.items = N.items.concat([{ s:++N.itemSeq, k:key }]).slice(-EXPLORE_COOP_ITEM_KEEP);
}
function exploreCoopApplyInput(ent, inp){
  if(inp.xv && inp.xv[1]) ent.exRunVote = [Number(inp.xv[0]) || 0, Number(inp.xv[1])];   // 連戦を続けるか
  if(inp.xg != null) ent.exGather = clamp(Math.floor(Number(inp.xg) || 0), 0, 999);
  if(inp.xe && !ent.exploreGear){
    const equip = {};
    for(const s in inp.xe){ const g = EXPLORE_GEAR[inp.xe[s]]; if(g && g.slot === s) equip[s] = inp.xe[s]; }
    const jw = {}; for(const k in inp.xj || {}) jw[k] = Object.values(inp.xj[k]).slice(0, exploreGearSlotsOf(k, (inp.xl || {})[k]));
    exploreApplyGear(ent, equip, inp.xl || {}, jw);
    hostForceFullNext = true;
  }
  for(const it of Object.values(inp.xi || {})){
    if(!it || !(it.s > (ent.exItemSeq || 0))) continue;
    ent.exItemSeq = it.s;
    exploreApplyItem(ent, it.k);
    hostForceFullNext = true;
  }
}

/* ===== authState に載せる物(ホスト→ゲスト) ===== */
const EXPLORE_WILD_STATES = ['wander', 'alert', 'chase', 'watch', 'flee', 'return'];
const exploreRel = (t, now)=> Math.round((t - now)*100)/100;
// 毎回送らなくてよい個体(眠っている敵はフル配信のときだけ)
function exploreCoopSkipEntity(e, full){ return game.exploreCoop && !full && (e.isExploreWild || e.isExploreBoss) && !!e.exploreAsleep; }
function exploreCoopPackEntity(o, e, full){
  if(e.isExploreWild) o.xw = [EXPLORE_WILD_STATES.indexOf(e.exState), Math.round(e.exAware*100), e.exploreAsleep ? 1 : 0, e.exTargetId || 0];
  else if(e.isExploreBoss) o.xb = exploreCoopPackBoss(e);
  else if(exploreIsHunter(e)){
    if(e.exFaintAt != null) o.xf = exploreRel(matchTime, e.exFaintAt);
    if(full && e.exploreGear) o.xe = e.exploreGear.equip;
  }
}
function exploreCoopPackBoss(b){
  const now = matchTime, rec = exploreBossRecord(b) || {}, p = b.exPending;
  const o = { s:b.exState, su:exploreRel(b.exStateUntil || 0, now), rn:b.exRoarN || 0, rk:b.exRoarKind || '',
    ts:b.exTiltSign || 1, tg:b.exTargetId || 0,
    f:(b.exRage?1:0) | (b.exBroken?2:0) | (b.exFled?4:0) | (rec.engaged?8:0) | (b.exploreAsleep?16:0) | (b.exploreLying?32:0) | (b.exDive?64:0) };
  if(p) o.p = { k:p.key, a:exploreRel(p.startAt, now), n:Math.round(p.startAt*100), t:exploreRel(p.fireAt, now), c:p.color,
    l:p.charge ? Math.round(p.charge.len) : 0,
    m:p.marks.map(m=>({ x:Math.round(m.x), y:Math.round(m.y), r:Math.round(m.r), t:exploreRel(m.fireAt, now),
      a:m.angle != null ? Math.round(m.angle*1000)/1000 : (p.charge ? Math.round(p.charge.ang*1000)/1000 : null) })) };
  return o;
}
function exploreCoopPackWorld(full){
  const st = exploreState;
  const o = { tl:exploreRel(st.endsAt, matchTime), f:st.faints, bh:Math.round(st.beaconHold*100)/100, bi:st.coopIn || 0, ba:st.coopAll || 0 };
  if(st.quest){ o.qn = st.quest.n; if(st.quest.done) o.qd = exploreRel(matchTime, st.quest.doneAt); if(st.quest.run) o.rn = exploreRunPack(); }
  if(full) o.co = st.crates.map((c, i)=> c.opened ? i : -1).filter(i=> i >= 0);
  return o;
}

/* ===== 受け取る側(network.js の applyAuthState から) ===== */
function exploreCoopApplyWorld(ex){
  if(!game.exploreCoop || !ex) return;
  const st = exploreState, end = matchTime + ex.tl;
  if(Math.abs(end - st.endsAt) > 0.4) st.endsAt = end;
  st.faints = Math.max(st.faints, ex.f || 0);
  st.beaconHold = ex.bh || 0; st.coopIn = ex.bi || 0; st.coopAll = ex.ba || 0;
  if(st.quest){ st.quest.n = ex.qn || 0; if(ex.qd != null) exploreQuestDone(matchTime - ex.qd); if(ex.rn) exploreRunApply(ex.rn); }
  for(const i of Object.values(ex.co || {})){ const c = st.crates[i]; if(c && !c.opened) exploreOpenCrate(c); }
}
// 自分が力尽きて運ばれるまでは、ホストの位置に引っ張られない(先に運び終えたホストの位置へ飛ぶため)
function exploreCoopHoldSelf(){
  const c = exploreState.card;
  return !!(game.exploreCoop && ((c && c.kind === 'faint' && !c.moved) || matchTime < exploreCoopNet.holdUntil));
}
// 運ばれた直後: ホストから「運んだあとの位置」が届くまで少し待つ(前の位置へ引き戻されないように)
function exploreCoopSelfMoved(){ exploreCoopNet.holdUntil = matchTime + EXPLORE_COOP_HOLD_SEC; selfPredHistory = []; selfCorrX = selfCorrY = 0; }
function exploreCoopApplyEntity(ent, a){
  if(ent.isExploreWild){
    if(!ent.alive && a.alive){   // 湧き直し
      ent.alive = true; ent.x = a.x; ent.y = a.y; ent.z = a.z; ent.hitFlash = 0; ent.exLastX = null;
      ent.exState = 'wander'; ent.exAware = 0;
    }
    const w = a.xw;
    if(!w) return;
    const s = EXPLORE_WILD_STATES[w[0]] || 'wander';
    ent.exTargetId = w[3];
    ent.exploreAsleep = !!w[2];
    if(s === 'alert' && ent.exState !== 'alert'){
      ent.exAlertAt = matchTime;
      if(player && w[3] === player.id) exploreHudOnSpotted(ent);
    }
    ent.exState = s;
    ent.exAware = w[1]/100;
  } else if(ent.isExploreBoss){
    if(a.xb) exploreCoopApplyBoss(ent, a.xb);
  } else if(exploreIsHunter(ent)){
    if(ent !== player){
      if(a.xf != null){ if(ent.exFaintAt == null) ent.exFaintAt = matchTime - a.xf; }
      else ent.exFaintAt = null;
      if(a.xe && !ent.exploreGear) exploreCoopShowGear(ent, a.xe);
    }
  }
}
// 仲間の着けた装備(見た目だけ。数字はホストから届く)
function exploreCoopShowGear(ent, equip){
  const w = EXPLORE_GEAR[equip.weapon];
  ent.exploreGear = { equip:{ ...equip }, lv:{}, jw:{}, skills:[], fx:{}, weapon: w ? w.sniper : null };
  Object.values(equip).forEach(k=> exploreGearBaked(k));
}
/* ボスの状態。変わり目では、ひとりのときと同じ関数(咆哮・部位破壊・転倒・討伐)をそのまま呼んで
   演出と自分の分の落とし物を出し、そのあとホストの値で上書きする */
function exploreCoopApplyBoss(b, d){
  const def = exploreBossDef(b), now = matchTime, prev = b.exState, f = d.f || 0;
  if(!def || prev === 'dying') return;
  b.exploreAsleep = !!(f & 16);
  b.exTargetId = d.tg;
  b.exRage = !!(f & 1);
  b.exDive = (f & 64) ? (b.exDive || { t0:now }) : null;
  b.exFled = !!(f & 4);
  if((f & 2) && !b.exBroken) exploreBossBreakPart(b, def);
  else if(d.s === 'stagger' && prev !== 'stagger') exploreBossTopple(b);
  else if(d.s === 'dying'){ exploreOnBossFelled(b, null); b.exTiltSign = d.ts; return; }
  else if(d.s === 'roar' && d.rn !== b.exRoarN) exploreBossStartRoar(b, d.rk);
  else if(d.s === 'flee' && prev !== 'flee') exploreBossFledShow(b, def);
  b.exRoarN = d.rn;
  // 予告。同じ予告は1回だけ作る。消えたと届いたら、手元の時計が少し遅れていてもその場で決着させる
  const p = d.p, cur = b.exPending;
  if(d.s !== 'fight') b.exPending = null;
  else if(p){
    if(p.n !== b.exPendN){
      const mv = EXPLORE_BOSS_MOVES[p.k];
      b.exPendN = p.n;
      if(mv){
        const ang = p.m[0] && p.m[0].a;
        const marks = p.m.map(m=>({ x:m.x, y:m.y, r:m.r, angle:m.a != null ? m.a : undefined, fanDeg: mv.shape === 'fan' ? mv.fanAngleDeg : undefined,
          rect: mv.shape === 'charge' ? { angle:m.a, len:m.r + b.radius, halfW:b.radius + 26 } : undefined, fireAt:now + m.t }));
        b.exPending = { key:p.k, mv, marks, color:p.c, charge: mv.shape === 'charge' ? { ang, len:p.l } : null, startAt:now + p.a, fireAt:now + p.t, dmg:0 };
        playSe(mv.rageOnly ? 'godRising' : 'spin');
      }
    }
  } else if(cur){
    cur.fireAt = Math.min(cur.fireAt, now);
    for(const m of cur.marks) m.fireAt = Math.min(m.fireAt, now);
    exploreBossTickPending(b, def);
    b.exPending = null;
  }
  b.exState = d.s;
  b.exStateUntil = now + d.su;
  b.exTiltSign = d.ts;
  b.exploreLying = !!(f & 32);
  const rec = exploreBossRecord(b);
  if(rec) rec.engaged = !!(f & 8);
}
