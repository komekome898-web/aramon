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
  const num = (v)=> Math.max(0, Math.floor(Number(v) || 0)), out = { pts:num(d.pts), tokens:num(d.tokens), clr:{}, book:{}, jw:{}, sv:[], sn:num(d.sn), wk:null, day:typeof d.day === 'string' ? d.day : '' };
  for(const k in EXPLORE_JEWELS) if(num(d.jw && d.jw[k])) out.jw[k] = num(d.jw[k]);
  if(Array.isArray(d.sv)) out.sv = d.sv.filter(exploreSurveyOk).slice(-EXPLORE_SURVEY.max);
  if(d.wk && num(d.wk.n) === exploreWeekNo()) out.wk = { n:num(d.wk.n), c:num(d.wk.c), t:num(d.wk.t) };   // 今週の達成回数と最短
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
function exploreQuestUsable(q, h){ return q.kind === 'survey' || q.kind === 'weekly' ? exploreStarOpen(q.star, h) : q.kind === 'up' ? exploreUpQuestOpen(q, h) : exploreStarOpen(q.star, h); }

/* ===== どの画面でも使う短い文字 ===== */
function exploreQuestName(id){ const q = exploreFindQuest(id); return q ? `★${q.star} ${q.name}` : '自由な探検'; }
// AR の札(受付の見出し・結果画面・ロビーで同じ形)
function exploreArHtml(a){
  return `<span class="eh-ar-n"><i>AR</i>${a.ar}</span><span class="eh-ar-bar"><i style="width:${Math.min(100, Math.round(a.have/a.need*100))}%"></i></span>`;
}

/* ===== 調査依頼・週替わりの依頼 =====
   どちらも EXPLORE_QUESTS と同じ形の依頼として扱う。id は 'sv<番号>' / 'wk'。協力では元の短い形(spec)を配る */
function exploreSurveyOk(v){ return !!(v && EXPLORE_BOSSES.some(b=> b.id === v.b) && EXPLORE_STARS[v.s] && EXPLORE_STARS[v.s].gem && v.u > 0 && v.l > 0 && v.f > 0 && v.r > 0); }
function exploreSurveyQuest(v){
  const b = EXPLORE_BOSSES.find(x=> x.id === v.b);
  return { id:'sv' + v.i, star:v.s, kind:'survey', bosses:[v.b], limit:Math.min(20, v.l)*60, faints:Math.min(3, v.f), crystal:!!v.v, jewels:Math.min(4, v.r), left:v.u, spec:v,
    name:`${v.v ? EXPLORE_CRYSTAL.name + 'の' : ''}${b.name}の痕跡`, by:'調査員', text:EXPLORE_SURVEY_NOTES[v.i % EXPLORE_SURVEY_NOTES.length] };
}
function exploreWeeklyQuest(star, week){
  const n = week == null ? exploreWeekNo() : week, W = EXPLORE_WEEKLY[((n % EXPLORE_WEEKLY.length) + EXPLORE_WEEKLY.length) % EXPLORE_WEEKLY.length];
  return { id:'wk', star, kind:'weekly', bosses:W.bosses, limit:W.limit, faints:W.rule === 'one' ? 1 : EXPLORE_MAX_FAINTS, crystal:W.rule === 'crystal', jewels:1, name:W.name, by:'村長', text:W.text, spec:{ wk:n, s:star } };
}
// いま受けられるいちばん上の★
function exploreTopStar(h){ let s = 1; for(let i = 2; i < EXPLORE_STARS.length; i++) if(exploreStarOpen(i, h)) s = i; return s; }
function exploreWeeklyNow(h){ return exploreWeeklyQuest(exploreTopStar(h)); }
/* 依頼を1つ見つける(id でも、配られた短い形でも)。無ければ null */
function exploreFindQuest(x, h){
  if(!x) return null;
  if(typeof x === 'object') return x.wk != null ? (EXPLORE_STARS[x.s] ? exploreWeeklyQuest(x.s, x.wk) : null) : exploreSurveyOk(x) ? exploreSurveyQuest(x) : null;
  if(x === 'wk') return exploreWeeklyNow(h || loadExploreHunt());
  if(/^sv\d/.test(x)){ const v = (h || loadExploreHunt()).sv.find(v=> 'sv' + v.i === x); return v ? exploreSurveyQuest(v) : null; }
  return exploreQuest(x);
}
// 調査依頼を1つ作る。相手はいま倒した主から選ばれやすい
function exploreNewSurvey(h, star, bossIds){
  const pick = (a)=> a[Math.floor(Math.random()*a.length)], b = Math.random() < .6 && bossIds.length ? pick(bossIds) : pick(EXPLORE_BOSSES).id;
  const v = Math.random() < EXPLORE_SURVEY.crystal ? 1 : 0, l = pick(EXPLORE_SURVEY.mins), f = pick(EXPLORE_SURVEY.faints);
  // 条件がきついほど報酬の枠が多い(1〜4)
  return { i:++h.sn, b, s:star, v, l, f, r:1 + v + (l === EXPLORE_SURVEY.mins[0] ? 1 : 0) + (f === 1 ? 1 : 0), u:EXPLORE_SURVEY.use };
}

/* ===== 宿し珠 ===== */
// 余っている珠の数(持っている数 − 装備に入れている数)
function exploreJewelFree(h, gear){ const o = { ...h.jw }; for(const k in gear.jw) for(const j of gear.jw[k]) o[j] = (o[j] || 0) - 1; for(const j in o) if(!(o[j] > 0)) delete o[j]; return o; }
// 装備 key の idx 番目の穴へ入れる(jewel=null で外す)
function exploreSetJewel(key, idx, jewel){
  const gear = loadExploreGear(), n = exploreGearSlotsOf(key, gear.lv[key]), list = (gear.jw[key] || []).slice();
  if(!gear.owned.includes(key) || idx >= n) return false;
  if(jewel && !(exploreJewelFree(loadExploreHunt(), gear)[jewel] > 0)) return false;
  if(jewel) list[Math.min(idx, list.length)] = jewel; else list.splice(idx, 1);
  if(list.length) gear.jw[key] = list; else delete gear.jw[key];
  saveExploreGear(gear);
  return true;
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
  const q = exploreFindQuest(id);
  exploreState.quest = q ? { q, star:q.star, S:EXPLORE_STARS[q.star], done:false, doneAt:0, n:0 } : null;
}
// このボスを出すか。依頼のときは相手だけ(採集の依頼では出ない)
function exploreQuestWantsBoss(def){ const Q = exploreState.quest; return Q ? (Q.q.bosses || []).includes(def.id) : !def.questOnly; }
// 力尽きてよい回数
function exploreMaxFaints(){ const Q = exploreState.quest; return Q && Q.q.faints || EXPLORE_MAX_FAINTS; }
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
  if(!exploreIsGuest()) for(const p of exploreHunters()) if(exploreHasSkill(p, 'regrow') && p.hp > 0 && p.hp < p.maxHp && !p.exploreAsleep) p.hp = Math.min(p.maxHp, p.hp + p.maxHp*EXPLORE_SKILLS.regrow.rate*(exploreState.tickDt || 0));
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
// 拾った素材が1つ増える確率
function exploreFindChance(p){ return ((p && p.exploreGear && p.exploreGear.fx.findPct) || 0) + (exploreHasSkill(p, 'forager') ? EXPLORE_SKILLS.forager.p : 0); }
function exploreSkillDmgMult(target, source, weak){
  let k = 1;
  if(target.isExploreBoss && target.exVariant) k *= target.exBroken ? EXPLORE_CRYSTAL.open : EXPLORE_CRYSTAL.shell;   // 晶殻: 殻を割るまで硬い
  if(target.isExploreBoss && source && source.exploreGear){
    const S = EXPLORE_SKILLS;
    if(weak && source.exploreGear.fx.weakPct) k *= 1 + source.exploreGear.fx.weakPct;
    if(weak && exploreHasSkill(source, 'keen')) k *= S.keen.weak;
    if(target.exRage && exploreHasSkill(source, 'ember')) k *= S.ember.rage;
    if(target.exBroken && exploreHasSkill(source, 'breaker')) k *= S.breaker.broken;
    if(source.exFuryUntil > matchTime && exploreHasSkill(source, 'fury')) k *= S.fury.dmg;
    if(target.exState === 'dormant' && exploreHasSkill(source, 'silent')) k *= S.silent.first;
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
  let pts = 0, tokens = 0, gold = 0, dia = 0, first = false, daily = false, survey = null;
  const best = [], jewels = [], today = new Date().toDateString();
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
      const kind = Q.q.kind;
      if(kind === 'survey'){
        const v = h.sv.find(x=> x.i === Q.q.spec.i && x.b === Q.q.spec.b);   // 協力で人の調査に付いていったときは減らない
        if(v && (!game.exploreCoop || netState.isHost) && --v.u <= 0) h.sv = h.sv.filter(x=> x !== v);
      } else if(kind === 'weekly'){
        const w = h.wk || (h.wk = { n:exploreWeekNo(), c:0, t:0 }), sec = Math.round(matchTime - EXPLORE_QUEST_AFTER_SEC);
        if(!w.c){ first = true; dia = EXPLORE_WEEKLY_REWARD.dia; tokens += EXPLORE_WEEKLY_REWARD.tokens; for(let i = 0; i < EXPLORE_WEEKLY_REWARD.jewels; i++) jewels.push(exploreRollJewel()); }
        w.c++; if(!w.t || sec < w.t) w.t = sec;
      } else {
        first = !h.clr[Q.q.id];
        if(first) dia = EXPLORE_QUEST_FIRST_DIA[S.band];
        h.clr[Q.q.id] = (h.clr[Q.q.id] || 0) + 1;
      }
      for(let i = 0; i < (Q.q.jewels || 0); i++) jewels.push(exploreRollJewel());
      if(Q.q.crystal){ pts *= EXPLORE_CRYSTAL.ap; for(const r of felled) if(r.broken) jewels.push(exploreRollJewel()); }
      if(h.day !== today){ h.day = today; daily = true; pts *= EXPLORE_DAILY_K; tokens *= EXPLORE_DAILY_K; }
      if(S.gem && h.sv.length < EXPLORE_SURVEY.max && Math.random() < EXPLORE_SURVEY.chance){ survey = exploreNewSurvey(h, Q.star, felled.map(r=> r.bossId)); h.sv.push(survey); }
      for(const j of jewels) h.jw[j] = (h.jw[j] || 0) + 1;
    }
  } else if(reason === 'return') pts += EXPLORE_AR_FREE.ret;
  pts = Math.round(pts);
  h.pts += pts; h.tokens += tokens;
  saveExploreHunt(h);
  if(dia) addWallet(0, dia);
  const a1 = exploreArOf(h);
  return { quest:Q ? Q.q.id : null, star:Q ? Q.star : 0, done, first, daily, jewels, survey, dia, gold, pts, tokens, from:a0, to:a1, best,
           opened:EXPLORE_QUESTS.filter(q=> !open0.includes(q.id) && exploreQuestUsable(q, h)).map(q=> q.id) };
}
