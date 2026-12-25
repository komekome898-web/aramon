/* =====================================================================
   探検のやり込み ― 依頼・AR(アドベンチャーランク)・狩りの証・図鑑の記録・セットの力
   ・**数字と一覧は data.js(EXPLORE_STARS / EXPLORE_QUESTS / EXPLORE_GEAR_LV_* / EXPLORE_SKILLS)が正。**
     ここは「選んでいる依頼」「進み具合の保存」「達成の判定」「終わったときの精算」だけ。画面は explore_hunt_ui.js
   ・試合の中では exploreState.quest = { q, star, S, done, doneAt, n } を見る。null なら今までの自由な探検
   ・協力: どの依頼かはホストが決めて配る(explore_coop.js の pack.q)。達成の判定もホスト。精算は人ごと
   ===================================================================== */
const EXPLORE_HUNT_KEY = 'aramon_explore_hunt_v1';   // アカウント同期する(ui.js の ACCOUNT_SYNC_KEYS)
let exploreHuntPick = null;                          // 次に出る依頼の id(null=自由な探検)

function loadExploreHunt(){
  let d = {};
  try{ d = JSON.parse(localStorage.getItem(EXPLORE_HUNT_KEY)) || {}; }catch(err){}
  const num = (v)=> Math.max(0, Math.floor(Number(v) || 0)), out = { pts:num(d.pts), tokens:num(d.tokens), clr:{}, book:{} };
  for(const q of EXPLORE_QUESTS) if(num(d.clr && d.clr[q.id])) out.clr[q.id] = num(d.clr[q.id]);
  for(const b of EXPLORE_BOSSES){ const r = (d.book || {})[b.id]; if(r) out.book[b.id] = { k:num(r.k), br:num(r.br), st:num(r.st), t:num(r.t) }; }
  return out;
}
function saveExploreHunt(h){
  try{ localStorage.setItem(EXPLORE_HUNT_KEY, JSON.stringify(h)); }catch(err){}
  if(typeof accountMarkDirty==='function') accountMarkDirty();
}

/* ===== AR ===== */
function exploreArNeed(lv){ return Math.round(EXPLORE_AR_BASE*(1 + (lv - 1)*EXPLORE_AR_GROW)); }
/* 今の AR。{ ar, have(この段で貯めた経験), need(次までに要る経験), gate(止めている昇格の依頼 or null) }
   昇格の前でも経験は貯まり続け、達成した瞬間にまとめて上がる */
function exploreArOf(h){
  let left = h.pts, ar = 1;
  const g = EXPLORE_AR_GATES.find(x=> !h.clr[x.quest]), cap = g ? g.ar : EXPLORE_AR_MAX;
  while(ar < cap && left >= exploreArNeed(ar)){ left -= exploreArNeed(ar); ar++; }
  return { ar, have:left, need:exploreArNeed(ar), gate: g && ar >= g.ar ? g.quest : null };
}
// 昇格の依頼は、AR がその関門に着いてから受けられる
function exploreUpQuestOpen(q, h){
  const g = EXPLORE_AR_GATES.find(x=> x.quest === q.id);
  return exploreArOf(h).ar >= g.ar;
}
// ★の解放に要る AR。昇格で開く段(★4・★7)は、昇格の依頼の達成も要る
function exploreStarAr(star){ return EXPLORE_STARS[star].ar; }
function exploreStarOpen(star, h){
  if(exploreArOf(h).ar < exploreStarAr(star)) return false;
  const g = EXPLORE_AR_GATES.find(x=> x.ar === exploreStarAr(star));
  return !g || !!h.clr[g.quest];
}
function exploreQuestUsable(q, h){ return q.kind === 'up' ? exploreUpQuestOpen(q, h) : exploreStarOpen(q.star, h); }

/* ===== どの画面でも使う短い文字 ===== */
function exploreQuestName(id){ const q = id && exploreQuest(id); return q ? `★${q.star} ${q.name}` : '自由な探検'; }
// AR の札(受付の見出し・結果画面・ロビーで同じ形)
function exploreArHtml(a){
  return `<span class="eh-ar-n"><i>AR</i>${a.ar}</span><span class="eh-ar-bar"><i style="width:${Math.min(100, Math.round(a.have/a.need*100))}%"></i></span>`;
}

/* ===== 狩りの証の交換 ===== */
function exploreTokenCost(key){
  for(const id in EXPLORE_BOSS_MATS) for(const t in EXPLORE_TOKEN_COST) if(EXPLORE_BOSS_MATS[id][t] === key) return { cost:EXPLORE_TOKEN_COST[t], tier:t, boss:id };
  return null;
}
// 交換できる段か(その段の依頼を受けられるようになってから。宝珠は極位)
function exploreTokenOpen(tier, h){ return tier === 'low' || exploreStarOpen(tier === 'high' ? 4 : 7, h); }
function exploreTokenTrade(key){
  const c = exploreTokenCost(key), h = loadExploreHunt();
  if(!c || !exploreTokenOpen(c.tier, h) || h.tokens < c.cost) return false;
  h.tokens -= c.cost; saveExploreHunt(h);
  addExploreStash(key, 1);
  return true;
}

/* ===== 試合の中 ===== */
// 自分の足で帰れた終わり方か(光の柱・全部持ち帰り)
function exploreIsHome(reason){ return reason === 'return' || reason === 'quest'; }
// 「ガンドレイクとガルヴァルクの討伐」「草原の盆地の素材を10個」
function exploreQuestGoalText(q){
  if(q.kind === 'gather') return `${exploreRegion(q.region).name}の素材を${q.n}個`;
  const n = q.bosses.map(id=> EXPLORE_BOSSES.find(b=> b.id === id).name);
  return n.length > 2 ? `大型${n.length}体の討伐` : `${n.join('と')}の討伐`;
}
// 依頼を試合へ載せる(exploreStart / exploreCoopBuild が、敵を置く前に呼ぶ)
function exploreQuestBegin(id){
  const q = id ? exploreQuest(id) : null;
  exploreState.quest = q ? { q, star:q.star, S:EXPLORE_STARS[q.star], done:false, doneAt:0, n:0 } : null;
}
// このボスを出すか。依頼のときは相手だけ(採集の依頼では出ない)
function exploreQuestWantsBoss(id){ const Q = exploreState.quest; return !Q || (Q.q.bosses || []).includes(id); }
function exploreQuestLimit(){ return exploreState.quest ? exploreState.quest.q.limit : EXPLORE_TIME_LIMIT; }
// 採集の依頼で数える素材か
function exploreQuestCounts(key){
  const Q = exploreState.quest;
  return !!(Q && Q.q.kind === 'gather' && EXPLORE_MATERIALS[key] && EXPLORE_MATERIALS[key].region === Q.q.region);
}
function exploreQuestOwnCount(){ let n = 0; for(const k in exploreState.bag) if(exploreQuestCounts(k)) n += exploreState.bag[k]; return n; }
// 進み { n, of }。協力の採集は全員の合計(ホストが数えて配る。人数が増えると要る数も増える)
function exploreQuestProgress(){
  const Q = exploreState.quest;
  if(!Q) return null;
  if(Q.q.kind === 'gather') return { n:game.exploreCoop ? Q.n : exploreQuestOwnCount(), of:Math.round(Q.q.n*(1 + 0.6*((Q.men || 1) - 1))) };
  return { n:exploreState.bosses.filter(r=> r.defeated).length, of:exploreState.bosses.length };
}
// 毎フレーム(updateExplore)。達成したら少し待ってから帰る
function exploreQuestTick(){
  const Q = exploreState.quest;
  if(!Q || exploreIsGuest()) return;
  if(!Q.done){
    if(Q.q.kind === 'gather') Q.n = exploreQuestOwnCount() + entities.reduce((s, e)=> s + (e.isRemoteHuman ? e.exGather || 0 : 0), 0);
    const p = exploreQuestProgress();
    if(p.of > 0 && p.n >= p.of) exploreQuestDone(matchTime);
  } else if(matchTime >= Q.doneAt + EXPLORE_QUEST_AFTER_SEC) exploreFinish('quest');
}
function exploreQuestDone(at){
  const Q = exploreState.quest;
  if(!Q || Q.done) return;
  Q.done = true; Q.doneAt = at;
  exploreState.endsAt = Math.max(exploreState.endsAt, at + EXPLORE_QUEST_AFTER_SEC + 5);   // 時間ぎりぎりの達成でも拾う時間を残す
  exploreState.hudSig = '';
  // 討伐の札と重ならないように少し遅らせる
  setTimeout(()=>{ if(game.explore && !game.over) exploreBanner('info', { text:`依頼達成！ ${EXPLORE_QUEST_AFTER_SEC}秒後に帰ります。落とし物を拾おう`, color:'#7dffb0', dur:4 }); }, Q.q.kind === 'gather' ? 0 : 5200);
}
// 達成後に帰るとき、まだ拾っていない素材も持ち帰る
function exploreQuestSweep(){
  for(const d of exploreState.drops) if(EXPLORE_MATERIALS[d.key]) exploreState.bag[d.key] = (exploreState.bag[d.key] || 0) + d.n;
  exploreState.drops.length = 0;
}

/* セットの力。攻めるほう(大型への倍率)と守るほう。explore.js の exploreDmgTakenMult から */
function exploreHasSkill(e, k){ return !!(e && e.exploreGear && e.exploreGear.skills && e.exploreGear.skills.includes(k)); }
function exploreSkillDmgMult(target, source, weak){
  let k = 1;
  if(target.isExploreBoss && source && source.exploreGear){
    const S = EXPLORE_SKILLS;
    if(weak && exploreHasSkill(source, 'keen')) k *= S.keen.weak;
    if(target.exRage && exploreHasSkill(source, 'ember')) k *= S.ember.rage;
    if(exploreHasSkill(source, 'slayer')) k *= S.slayer.boss*(weak ? S.slayer.weak : 1);
  } else if(exploreHasSkill(target, 'steady') && target.hp < target.maxHp*EXPLORE_SKILLS.steady.low) k *= EXPLORE_SKILLS.steady.taken;
  return k;
}

/* ===== 精算(exploreFinish から1回だけ) =====
   返り値 = 結果画面に出す物。ゴールドは goldRows として返し、足すのは exploreFinish */
function exploreHuntSettle(reason){
  const h = loadExploreHunt(), Q = exploreState.quest, S = Q ? Q.S : null, a0 = exploreArOf(h);
  const open0 = EXPLORE_QUESTS.filter(q=> exploreQuestUsable(q, h)).map(q=> q.id);
  const felled = exploreState.bosses.filter(r=> r.defeated), done = reason === 'quest';
  let pts = 0, tokens = 0, gold = 0, dia = 0, first = false;
  const best = [];
  for(const r of felled){
    const b = h.book[r.bossId] || (h.book[r.bossId] = { k:0, br:0, st:0, t:0 }), sec = Math.round(r.killSec || 0);
    b.k++; if(r.broken) b.br++;
    if(Q && Q.star > b.st) b.st = Q.star;
    if(sec > 0 && (!b.t || sec < b.t)){ if(b.t) best.push(r.bossId); b.t = sec; }
    pts += S ? S.ap : EXPLORE_AR_FREE.boss;
    tokens += S ? S.token : 1;
  }
  if(Q){
    if(Q.q.kind === 'gather' && done) pts += S.ap*EXPLORE_AR_ITEM_K;
    if(!done){ pts *= EXPLORE_AR_FAIL_K; }
    else {
      gold = EXPLORE_QUEST_GOLD_K*Q.star*Math.max(1, (Q.q.bosses || []).length);
      first = !h.clr[Q.q.id];
      if(first) dia = EXPLORE_QUEST_FIRST_DIA[S.band];
      h.clr[Q.q.id] = (h.clr[Q.q.id] || 0) + 1;
    }
  } else if(reason === 'return') pts += EXPLORE_AR_FREE.ret;
  pts = Math.round(pts);
  h.pts += pts; h.tokens += tokens;
  saveExploreHunt(h);
  if(dia) addWallet(0, dia);
  const a1 = exploreArOf(h);
  return { quest:Q ? Q.q.id : null, star:Q ? Q.star : 0, done, first, dia, gold, pts, tokens, from:a0, to:a1, best,
           opened:EXPLORE_QUESTS.filter(q=> !open0.includes(q.id) && exploreQuestUsable(q, h)).map(q=> q.id) };
}
