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
  const num = (v)=> Math.max(0, Math.floor(Number(v) || 0)), out = { pts:num(d.pts), tokens:num(d.tokens), clr:{}, book:{}, jw:{}, tf:{}, nr:{}, sv:[], sn:num(d.sn), wk:null, day:typeof d.day === 'string' ? d.day : '' };
  for(const k in EXPLORE_JEWELS) if(num(d.jw && d.jw[k])) out.jw[k] = num(d.jw[k]);
  if(Array.isArray(d.sv)) out.sv = d.sv.filter(exploreSurveyOk).slice(-EXPLORE_SURVEY.max);
  if(d.wk && num(d.wk.n) === exploreWeekNo()) out.wk = { n:num(d.wk.n), c:num(d.wk.c), t:num(d.wk.t) };   // 今週の達成回数と最短
  for(const q of EXPLORE_QUESTS) if(num(d.clr && d.clr[q.id])) out.clr[q.id] = num(d.clr[q.id]);
  for(const q of EXPLORE_QUESTS) if(num(d.tf && d.tf[q.id])) out.tf[q.id] = num(d.tf[q.id]);   // 猛者で達成した回数
  for(const q of EXPLORE_QUESTS) for(const k of [q.id, q.id + '!']) if(num(d.nr && d.nr[k])) out.nr[k] = Math.min(99, num(d.nr[k]));   // 失敗したときに削れていた割合(%)の最高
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
function exploreQuestUsable(q, h){ return q.tough && !h.clr[q.id] ? false : q.kind === 'survey' || q.kind === 'weekly' ? exploreStarOpen(q.star, h) : q.kind === 'up' ? exploreUpQuestOpen(q, h) : exploreStarOpen(q.star, h); }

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
  return x.endsWith('!') ? exploreToughQuest(exploreQuest(x.slice(0, -1))) : exploreQuest(x);
}
/* 猛者の依頼。選ぶときも配るときも「依頼のid + '!'」の1つの文字列。id は元の依頼のまま(達成の記録・招待で同じ依頼として扱う) */
function exploreToughQuest(q){ return q && q.kind === 'hunt' ? { ...q, tough:true, spec:q.id + '!', name:'猛者・' + q.name } : null; }
// その依頼の強さと報酬の行(EXPLORE_STARS に猛者の倍率を掛けた物)
function exploreQuestS(q){
  const S = EXPLORE_STARS[q.star], T = EXPLORE_TOUGH;
  return q.tough ? { ...S, hp:S.hp*T.hp, dmg:S.dmg*T.dmg, gap:S.gap*T.gap, ap:Math.round(S.ap*T.ap), token:S.token*T.token, gem:S.gem*T.gem } : S;
}
function exploreQuestGold(q){ return Math.round(EXPLORE_QUEST_GOLD_K*q.star*Math.max(1, (q.bosses || []).length)*(q.tough ? EXPLORE_TOUGH.gold : 1)); }
function exploreQuestFirstDia(q){ return Math.round(EXPLORE_QUEST_FIRST_DIA[EXPLORE_STARS[q.star].band]*(q.tough ? EXPLORE_TOUGH.dia : 1)); }
function exploreQuestFresh(q, h){ return !(q.tough ? h.tf : h.clr)[q.id]; }   // まだ達成していないか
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
  exploreState.quest = q ? { q, star:q.star, S:exploreQuestS(q), done:false, doneAt:0, clearSec:0, n:0, run:null } : null;
}
// このボスを出すか。依頼のときは相手だけ(採集の依頼では出ない)
function exploreQuestWantsBoss(def){ const Q = exploreState.quest; return Q ? (Q.q.bosses || []).includes(def.id) : !def.questOnly; }
// 力尽きてよい回数
function exploreMaxFaints(){ const Q = exploreState.quest; if(exploreRunFighting()) return Q.run.f0 + 1; return Q && Q.q.faints || EXPLORE_MAX_FAINTS; }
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
  const own = exploreState.bosses.filter(r=> !r.run);   // 連戦の相手は依頼の数に入れない
  return { n:own.filter(r=> r.defeated).length, of:own.length };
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
  } else if(Q.run) exploreRunTick(Q);
  else if(matchTime >= Q.doneAt + EXPLORE_QUEST_AFTER_SEC) exploreFinish('quest');
}
/* ===== 連戦(数字は data.js の EXPLORE_RUN)=====
   Q.run = { st, i, next, until, f0, id, choice, yes, all }
     st: 'offer'=選んでいる / 'rest'=次が来るのを待つ / 'fight'=戦っている / 'end'=全部倒した(25秒後に帰る)
     i=倒した数(=受け取れる上乗せの数) / next=次の相手 / until=その段の終わり / f0=始めたときの力尽き回数
   ソロとホストが進め、ゲストは届いた値を写すだけ(exploreRunApply) */
function exploreRunFighting(){ const Q = exploreState.quest; return !!(Q && Q.run && Q.run.st === 'fight' && !exploreState.finished); }
function exploreRunNext(Q){
  const seen = exploreState.bosses.map(r=> r.bossId);
  const ok = EXPLORE_BOSSES.filter(b=> ELEMENTS[b.element] && EXPLORE_QUESTS.some(q=> q.star <= Q.star && (q.bosses || []).includes(b.id)));   // その★までの依頼に出る相手だけ
  const fresh = ok.filter(b=> !seen.includes(b.id)), list = fresh.length ? fresh : ok.filter(b=> b.id !== seen[seen.length - 1]);
  return list.length ? list[Math.floor(Math.random()*list.length)].id : null;
}
function exploreRunOffer(Q, i){
  const next = i < EXPLORE_RUN.mult.length ? exploreRunNext(Q) : null;
  Q.run = { st:next ? 'offer' : 'end', i, next, until:matchTime + EXPLORE_QUEST_AFTER_SEC, f0:0, id:0, choice:0, yes:0, all:1 };
  for(const p of exploreHunters()) p.exRunVote = null;
  if(next && window.__aramonMon3D) window.__aramonMon3D.preload(EXPLORE_BOSSES.find(b=> b.id === next).skinId);
}
// 上乗せの中身。n体ぶん倒したときの合計
function exploreRunGain(Q, n){
  const k = EXPLORE_RUN.mult.slice(0, n).reduce((s, m)=> s + m, 0);
  return { pts:Math.round(Q.S.ap*k), tokens:Math.round(Q.S.token*k), gold:Math.round(EXPLORE_QUEST_GOLD_K*Q.star*(Q.q.tough ? EXPLORE_TOUGH.gold : 1)*k) };
}
// 選ぶ(1=続ける 2=帰る)。協力は全員が「続ける」で決まり、1人でも「帰る」なら帰る
function exploreRunChoose(v){
  const Q = exploreState.quest, R = Q && Q.run;
  if(!R || R.st !== 'offer' || R.choice) return;
  R.choice = v;
  exploreState.runLog = (exploreState.runLog || '') + (v === 1 ? 'g' : 'h');
  if(!exploreIsGuest()) player.exRunVote = [R.i, v];
}
function exploreRunTick(Q){
  const R = Q.run;
  if(R.st === 'offer'){
    const hs = exploreHunters().filter(p=> !p.exGone), v = hs.map(p=> p.exRunVote && p.exRunVote[0] === R.i ? p.exRunVote[1] : 0);
    R.all = hs.length; R.yes = v.filter(x=> x === 1).length;
    if(v.includes(2)) R.st = 'end';
    else if(R.yes === R.all){ R.st = 'rest'; }
    else if(matchTime >= R.until) exploreFinish('quest');
    exploreState.endsAt = Math.max(exploreState.endsAt, R.until + 5);
  } else if(R.st === 'rest'){
    if(matchTime >= R.until) exploreRunStart(Q);
  } else if(R.st === 'fight'){
    const rec = exploreState.bosses.find(r=> r.id === R.id);
    if(rec && rec.defeated) exploreRunOffer(Q, R.i + 1), exploreState.endsAt = Q.run.until + 5;
    else if(matchTime >= R.until) exploreFinish('quest');   // 時間切れ(上乗せを失う。判定は exploreHuntSettle)
  } else if(matchTime >= R.until) exploreFinish('quest');
}
// 次の大型を出す(ホスト・ソロ)
function exploreRunStart(Q){
  const R = Q.run, def = EXPLORE_BOSSES.find(b=> b.id === R.next), hs = exploreHunters();
  const c = hs.find(p=> !p.exploreAsleep) || player, from = exploreState.beacon || c, a0 = Math.atan2(from.y - c.y, from.x - c.x);
  // 近くの平らな所。フィールドの中へ向けて置く
  let sp = null;
  for(let i = 0; i < 8 && !sp; i++){
    const a = a0 + (i % 2 ? 1 : -1)*Math.ceil(i/2)*0.7, x = clamp(c.x + Math.cos(a)*EXPLORE_RUN.dist, 600, WORLD.w - 600), y = clamp(c.y + Math.sin(a)*EXPLORE_RUN.dist, 600, WORLD.h - 600);
    if(dist(c, { x, y }) > EXPLORE_RUN.dist*0.7) sp = exploreFlatSpot(x, y, 260, def.radius);
  }
  if(!sp) sp = exploreFlatSpot(c.x + EXPLORE_RUN.dist*0.6, c.y, 200, def.radius);
  const b = exploreAddBoss(def, sp, 900, (exploreRegionAt(sp.x, sp.y) || { id:def.region }).id, true);
  R.st = 'fight'; R.id = b.id; R.until = matchTime + EXPLORE_RUN.limit; R.f0 = exploreState.faints;
  exploreState.endsAt = R.until;
  for(const p of hs) if(p.alive && !p.exploreAsleep){ p.hp = Math.min(p.maxHp, p.hp + p.maxHp*EXPLORE_RUN.heal); p.guts = p.maxGuts; }
  exploreRunShowStart(def);
}
function exploreRunShowStart(def){
  exploreState.hudSig = '';
  exploreBanner('info', { text:`${def.name}が現れた！ 1回でも力尽きると上乗せを失います`, color:'#ffd35a', dur:3.5 });
  playSe('jakiin');
}
// 上乗せを受け取れるか、失ったか。連戦をしていなければ null
function exploreRunResult(Q){
  const R = Q && Q.run;
  if(!R || (!R.i && R.st !== 'fight')) return null;
  return { n:R.i, lost:R.st === 'fight', ...exploreRunGain(Q, R.i) };
}
// 協力: 配る値と、受け取る側
function exploreRunPack(){
  const R = exploreState.quest.run; if(!R) return null;
  const rec = R.id ? exploreState.bosses.find(r=> r.id === R.id) : null;
  return { s:R.st, i:R.i, b:R.next || '', u:exploreRel(R.until, matchTime), f:R.f0, y:R.yes, a:R.all, e:rec ? [R.id, rec.nestX, rec.nestY] : null };
}
function exploreRunApply(o){
  const Q = exploreState.quest; if(!Q || !o) return;
  const old = Q.run, same = old && old.i === o.i;
  const R = Q.run = { st:o.s, i:o.i, next:o.b || null, until:matchTime + o.u, f0:o.f, id:o.e ? o.e[0] : 0, choice:same ? old.choice : 0, yes:o.y, all:o.a };
  if(o.e && !exploreState.bosses.some(r=> r.id === o.e[0])){
    const def = EXPLORE_BOSSES.find(b=> b.id === o.b);
    if(def){ const b = exploreAddBoss(def, { x:o.e[1], y:o.e[2] }, 900, (exploreRegionAt(o.e[1], o.e[2]) || { id:def.region }).id, true, o.e[0]); if(b) exploreRunShowStart(def); }
  } else if(!same && R.next && window.__aramonMon3D) window.__aramonMon3D.preload(EXPLORE_BOSSES.find(b=> b.id === R.next).skinId);
}
function exploreQuestDone(at){
  const Q = exploreState.quest;
  if(!Q || Q.done) return;
  Q.done = true; Q.doneAt = at; Q.clearSec = Math.round(at);
  if(Q.q.kind === 'hunt' && !exploreIsGuest()) exploreRunOffer(Q, 0);
  exploreState.endsAt = Math.max(exploreState.endsAt, at + EXPLORE_QUEST_AFTER_SEC + 5);   // 時間ぎりぎりの達成でも拾う時間を残す
  exploreState.hudSig = '';
  // 討伐の札と重ならないように少し遅らせる
  setTimeout(()=>{ if(game.explore && !game.over) exploreBanner('info', { text:Q.run ? '依頼達成！ 落とし物を拾って、帰るか続けるかを選ぼう' : `依頼達成！ ${EXPLORE_QUEST_AFTER_SEC}秒後に帰ります。落とし物を拾おう`, color:'#7dffb0', dur:4 }); }, Q.q.kind === 'gather' ? 0 : 5200);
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
/* 失敗したとき、討伐までどこまで削れていたか(%)。**測った体力だけで出す**(惜しく見せる細工はしない)。
   途中でやめた・相手がいない依頼・もう達成した依頼の記録は残さない。{ now, best(これまでの最高) } か null */
function exploreHuntNear(reason, h){
  const Q = exploreState.quest;
  if(!Q || (reason !== 'faint' && reason !== 'timeup') || !(Q.q.bosses || []).length || !exploreState.bosses.length) return null;
  const cut = exploreState.bosses.reduce((s, r)=>{ const b = getEntity(r.id); return s + (r.defeated ? 1 : b && b.maxHp > 0 ? 1 - clamp(b.hp/b.maxHp, 0, 1) : 0); }, 0);
  const now = Math.min(99, Math.floor(cut/exploreState.bosses.length*100)), key = Q.q.id + (Q.q.tough ? '!' : '');
  if(!EXPLORE_QUESTS.some(q=> q.id === Q.q.id) || !exploreQuestFresh(Q.q, h)) return { now, best:0 };
  const best = h.nr[key] || 0;
  h.nr[key] = Math.max(best, now);
  return { now, best };
}
function exploreHuntSettle(reason){
  const h = loadExploreHunt(), Q = exploreState.quest, S = Q ? Q.S : null, a0 = exploreArOf(h);
  const open0 = EXPLORE_QUESTS.filter(q=> exploreQuestUsable(q, h)).map(q=> q.id);
  const felled = exploreState.bosses.filter(r=> r.defeated), done = reason === 'quest', near = exploreHuntNear(reason, h);
  let pts = 0, tokens = 0, gold = 0, dia = 0, first = false, daily = false, survey = null;
  const best = [], jewels = [], today = new Date().toDateString();
  for(const r of felled){
    const b = h.book[r.bossId] || (h.book[r.bossId] = { k:0, br:0, st:0, t:0 }), sec = Math.round(r.killSec || 0);
    b.k++; if(r.broken) b.br++;
    if(Q && Q.star > b.st) b.st = Q.star;
    if(sec > 0 && (!b.t || sec < b.t)){ if(b.t) best.push(r.bossId); b.t = sec; }
    if(r.run) continue;   // 連戦の相手の報酬は上乗せ(下の run)
    pts += S ? S.ap : EXPLORE_AR_FREE.boss;
    tokens += S ? S.token : 1;
  }
  if(Q){
    if(Q.q.kind === 'gather' && done) pts += S.ap*EXPLORE_AR_ITEM_K;
    if(!done){ pts *= EXPLORE_AR_FAIL_K; }
    else {
      gold = exploreQuestGold(Q.q);
      const kind = Q.q.kind;
      if(kind === 'survey'){
        const v = h.sv.find(x=> x.i === Q.q.spec.i && x.b === Q.q.spec.b);   // 協力で人の調査に付いていったときは減らない
        if(v && (!game.exploreCoop || netState.isHost) && --v.u <= 0) h.sv = h.sv.filter(x=> x !== v);
      } else if(kind === 'weekly'){
        const w = h.wk || (h.wk = { n:exploreWeekNo(), c:0, t:0 }), sec = Q.clearSec;
        if(!w.c){ first = true; dia = EXPLORE_WEEKLY_REWARD.dia; tokens += EXPLORE_WEEKLY_REWARD.tokens; for(let i = 0; i < EXPLORE_WEEKLY_REWARD.jewels; i++) jewels.push(exploreRollJewel()); }
        w.c++; if(!w.t || sec < w.t) w.t = sec;
      } else {
        first = exploreQuestFresh(Q.q, h);
        if(first) dia = exploreQuestFirstDia(Q.q);
        if(Q.q.tough) h.tf[Q.q.id] = (h.tf[Q.q.id] || 0) + 1;
        h.clr[Q.q.id] = (h.clr[Q.q.id] || 0) + 1;
      }
      for(let i = 0; i < (Q.q.jewels || 0); i++) jewels.push(exploreRollJewel());
      if(Q.q.crystal){ pts *= EXPLORE_CRYSTAL.ap; for(const r of felled) if(r.broken && !r.run) jewels.push(exploreRollJewel()); }
      if(h.day !== today){ h.day = today; daily = true; pts *= EXPLORE_DAILY_K; tokens *= EXPLORE_DAILY_K; }
      if(S.gem && h.sv.length < EXPLORE_SURVEY.max && Math.random() < EXPLORE_SURVEY.chance){ survey = exploreNewSurvey(h, Q.star, felled.map(r=> r.bossId)); h.sv.push(survey); }
      for(const j of jewels) h.jw[j] = (h.jw[j] || 0) + 1;
    }
  } else if(reason === 'return') pts += EXPLORE_AR_FREE.ret;
  const run = done ? exploreRunResult(Q) : null;
  if(run && !run.lost){ pts += run.pts; tokens += run.tokens; }
  pts = Math.round(pts);
  h.pts += pts; h.tokens += tokens;
  saveExploreHunt(h);
  if(dia) addWallet(0, dia);
  const a1 = exploreArOf(h);
  return { quest:Q ? Q.q.id : null, tough:!!(Q && Q.q.tough), kind:Q ? Q.q.kind : null, star:Q ? Q.star : 0, near, run, done, first, daily, jewels, survey, dia, gold, pts, tokens, from:a0, to:a1, best,
           opened:EXPLORE_QUESTS.filter(q=> !open0.includes(q.id) && exploreQuestUsable(q, h)).map(q=> q.id) };
}

/* ===== 招待とシェア =====
   リンクは q.html?q=<依頼>(部屋の仲間を呼ぶときは &r=<入口>~<部屋>)。開いた人は同じ依頼の画面か、その部屋へ直接入る。
   調査・週替わりの依頼は人ごとに違うので、その★の相手だけが分かる決まった依頼へ読み替える */
const EXPLORE_INVITE_URL = SHARE_URL.replace('index.html', 'q.html');
function exploreInviteQuestId(q){
  if(!q) return null;
  if(exploreQuest(q.id)) return q.id;
  const same = EXPLORE_QUESTS.filter(x=> (x.bosses || []).some(b=> (q.bosses || []).includes(b)));
  return same.length ? same.sort((a, b)=> Math.abs(a.star - q.star) - Math.abs(b.star - q.star))[0].id : null;
}
function exploreInviteLink(questId, room){
  const q = [questId ? 'q=' + encodeURIComponent(questId) : '', room ? 'r=' + encodeURIComponent(room) : ''].filter(Boolean).join('&');
  return EXPLORE_INVITE_URL + (q ? '?' + q : '');
}
// リンクから来たか。{ q:依頼 or null, room:{ key, id } or null } / 普通に開いたときは null
let exploreInvite = null;
(()=>{
  let p; try{ p = new URLSearchParams(location.search); }catch(err){ return; }
  const q = exploreQuest(p.get('q') || ''), r = (p.get('r') || '').match(/^([\w-]{4,60})~([\w-]{4,60})$/);
  if(q || r) exploreInvite = { q:q || null, room:r ? { key:r[1], id:r[2] } : null };
})();
/* ロビーに着いたら1回だけ開く(ui.js の titleLobbyPopups)。true を返したら、ほかの札は出さない */
function exploreInviteOpen(){
  const v = exploreInvite; if(!v) return false;
  exploreInvite = null;
  try{ history.replaceState(null, '', location.pathname); }catch(err){}   // 読み直しでもう一度入らないように
  if(!game.selectedElement) game.selectedElement = 'fire';
  setLobbyMode('explore');
  const show = ()=>{
    openExploreHunt('quest');
    const q = v.q; if(!q) return;
    if(exploreQuestUsable(q, loadExploreHunt())){ exploreHuntView.sel = exploreHuntPick = q.id; exploreHuntView.star = q.star; }
    else { exploreHuntView.star = q.star; pushToast(`招待された依頼「${q.name}」は AR${exploreStarAr(q.star)} から受けられます`); }
    renderExploreHunt();
  };
  if(!v.room){ show(); return true; }
  (async()=>{
    for(let i = 0; i < 40 && !window.__aramonJoinRoom; i++) await new Promise(r=> setTimeout(r, 250));   // 通信の準備を待つ(最大10秒)
    pushToast('招待された部屋に入っています…');
    if(!(await joinSelectedRoom(v.room.id, v.room.key, null, { quiet:true }))){ pushToast('その部屋はもう出発したか、満員でした'); show(); }
  })();
  return true;
}
/* 仲間を呼ぶ(部屋の待機画面のボタン)。端末の共有の画面を開き、無ければ文をコピーする。**押した直後に同期で呼ぶこと** */
function exploreInviteFriends(){
  const q = exploreHuntPick ? exploreFindQuest(exploreHuntPick) : null, key = window.__aramonLobbyEntryId, room = netState.isHost && key && netState.roomId ? `${key}~${netState.roomId}` : null;
  const url = exploreInviteLink(exploreInviteQuestId(q), room);
  const text = q ? `荒野モン動で「★${q.star} ${q.name}」に挑戦中！一緒に行こう(3人まで)` : '荒野モン動で一緒に探検しよう(3人まで)';
  if(navigator.share){ navigator.share({ text, url }).catch(()=>{}); return; }
  const done = ()=> pushToast('招待のリンクをコピーしました');
  if(navigator.clipboard) navigator.clipboard.writeText(`${text}\n${url}`).then(done, ()=> pushToast('コピーできませんでした'));
}
/* 結果のシェア。openShareOverlay(s.spec, s.text) に渡す。res = 結果画面の材料(res.hunt がある依頼の結果だけ) */
function buildExploreShare(res){
  const H = res.hunt, Q = exploreState.quest, q = Q && Q.q; if(!H || !q) return null;
  const names = (q.bosses || []).map(id=> EXPLORE_BOSSES.find(b=> b.id === id)), main = names[names.length - 1], sec = Q.clearSec;
  const time = q.kind !== 'gather' && sec > 0 ? fmtTime(sec) : null, band = EXPLORE_BANDS[Q.S.band];
  const art = main ? exploreShareArt(main) : null;
  const spec = {
    accent:main ? main.color : '#7dffb0', accent2:'#14261e', player:sharePlayerName(), score:`★${q.star}`, unit:'達成', headline:`★${q.star} 達成！`, sub:q.name,
    bg:`images/explore/region_${main ? main.region : 'meadow'}.webp`, image:art || shareArtImage(game.selectedElement || 'fire', null), imageLabel:main ? main.name : '探検',
    rows:[...(time ? [{ label:'狩りの時間', value:time }] : []), { label:'AR', value:String(H.to.ar) }, { label:'力尽き', value:`${exploreState.faints || 0}回` }].slice(0, 4),
    chips:['探検', band ? band.name : '', ...(H.best.length ? ['🏆 最短記録'] : []), ...(q.crystal ? [EXPLORE_CRYSTAL.name] : [])].filter(Boolean),
  };
  const text = buildShareText([`${names.map(b=> b.name).join('と') || q.name}を${names.length ? '討伐' : '達成'}！${time ? `(${time})` : ''}`, `荒野モン動の探検「★${q.star} ${q.name}」`, 'リンクを開くと同じ依頼に挑めます'], null, exploreInviteLink(exploreInviteQuestId(q)));
  return { spec, text };
}
// シェアの絵に出す大型の顔。結果画面に出ている絵をそのまま使う(読み終わっていなければ null)
function exploreShareArt(def){
  const full = document.querySelector('#exploreResultShareArt img:not([data-shot-el])');   // 立体の立ち姿(描き終わっていれば)
  if(full && full.complete && full.naturalWidth) return full;
  const im = [...document.querySelectorAll('#exploreResultOverlay img, #exploreHuntOverlay img')].find(i=> i.alt === def.name && i.complete && i.naturalWidth);
  return im || (def.img ? null : shareArtImage(def.element, def.skinId));
}
// 称号の条件(ui.js の titleConditionMet から)
function exploreTitleMet(t){
  const h = loadExploreHunt();
  if(t.ar) return exploreArOf(h).ar >= t.ar;
  if(t.all) return EXPLORE_BOSSES.every(b=> h.book[b.id] && h.book[b.id].k > 0);
  if(t.quest) return t.quest.every(id=> h.clr[id]);
  if(t.lv){ const g = loadExploreGear(); return g.owned.some(k=> (g.lv[k] || 1) >= t.lv); }
  return false;
}
