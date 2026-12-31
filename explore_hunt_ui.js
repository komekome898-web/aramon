/* =====================================================================
   探検の「狩りの受付」画面(#exploreHuntOverlay)― 依頼 / 素材の交換 / 図鑑 と、結果画面に足す行
   ・決まりと数字は data.js、進み具合は explore_hunt.js。ここは並べて選ばせるだけ
   ・選んだ依頼(exploreHuntPick)は、1人の出発でも、部屋を作るときでも使う
   ・背景は相手のいる地域の景色(images/explore/region_<地域>.webp。焼き方は tools/pick_art.mjs)。
     中央の1体はロビーの立体を借りる(stageLend)。相手が2体以上のときは立ち姿の絵(monShotImgTag)を並べる
   ・R1 箱は画面から決める(画面いっぱい)。R2 送れるのは依頼の一覧と右の説明だけ。見出し・★の段・出発は外。
     R3 縦が足りないときに削る順: 中央の依頼文 → 目標の札 → 右の説明(指で送る)。出発と★の段は削らない
   ===================================================================== */
const exploreHuntView = { tab:'quest', star:null, sel:undefined, trade:null, book:null };
const _eh = (id)=> document.getElementById(id);
const huntBossDef = (id)=> EXPLORE_BOSSES.find(b=> b.id === id);
const explorePctText = (p)=> `${+(p*100).toFixed(1)}%`;
const EXPLORE_TIER_LABEL = { low:'下位', high:'上位', apex:'極位', gem:'宝珠' };

/* ===== 目標の装備(この端末だけの覚え書き) =====
   工房で1つ決めておくと、足りない素材が出る依頼と素材に印が付く。{ key } だけを持ち、足りない物は毎回計算する */
const EXPLORE_GOAL_KEY = 'aramon_explore_goal_v1';
function loadExploreGoal(){ try{ const k = localStorage.getItem(EXPLORE_GOAL_KEY); return EXPLORE_GEAR[k] ? k : null; }catch(err){ return null; } }
function saveExploreGoal(k){ try{ k ? localStorage.setItem(EXPLORE_GOAL_KEY, k) : localStorage.removeItem(EXPLORE_GOAL_KEY); }catch(err){} }
// { key, label, rows:[{key,need,have}], lack:Set(足りない素材), ok } / 目標なし・もう上げられないときは null
function exploreGoalInfo(){
  const key = loadExploreGoal();
  if(!key) return null;
  const gear = loadExploreGear(), stash = loadExploreStash(), has = gear.owned.includes(key);
  const c = has ? exploreGearUpCheck(key, gear, stash) : exploreGearCraftCheck(key, stash, gear);
  if(has && !c.cost) return null;
  return { key, label: has ? `Lv${c.lv + 1}` : '作る', rows:c.rows, ok:c.ok, lack:new Set(c.rows.filter(r=> r.have < r.need).map(r=> r.key)) };
}

/* ===== 依頼で手に入る素材 ===== [{ key, tag, gem }] */
function exploreQuestMats(q){
  if(!q) return EXPLORE_BOSSES.filter(b=> !b.questOnly).map(b=> ({ key:EXPLORE_BOSS_MATS[b.id].low, tag:b.name }));
  if(q.kind === 'gather') return Object.keys(EXPLORE_MATERIALS).filter(k=> EXPLORE_MATERIALS[k].region === q.region).map(key=> ({ key, tag:'補給箱・野生' }));
  const S = exploreQuestS(q);
  return q.bosses.flatMap(id=>{
    const m = EXPLORE_BOSS_MATS[id], out = [{ key:m[S.band], tag:'必ず' }];
    if(S.gem) out.push({ key:m.gem, tag:explorePctText(S.gem), gem:true });
    return out;
  });
}
// その素材が出る、いま受けられる依頼のうち、いちばん短く済む物(相手が少ない → ★が低い)
function exploreQuestFor(key, h){
  return EXPLORE_QUESTS.filter(q=> exploreQuestUsable(q, h) && exploreQuestMats(q).some(m=> m.key === key))
    .sort((a, b)=> (a.bosses || []).length - (b.bosses || []).length || a.star - b.star)[0] || null;
}
// 週替わりか調査依頼(★の段ではなく「特別」の段に並ぶ)
const huntIsSpecial = (q)=> !!q && (q.kind === 'weekly' || q.kind === 'survey');
const huntStarOf = (q)=> !q ? 0 : huntIsSpecial(q) ? -1 : q.star;
// 今週が終わるまで(「あと3日」「あと5時間」)
function huntWeekLeft(){ const ms = EXPLORE_WEEKLY_START + (exploreWeekNo() + 1)*6048e5 - Date.now(), d = Math.floor(ms/864e5); return d >= 1 ? `あと${d}日` : `あと${Math.max(1, Math.ceil(ms/36e5))}時間`; }
// 次に薦める依頼: 受けられる中で、まだ達成していない昇格 → いちばん上の★の未達成 → いちばん上の★
function exploreQuestSuggest(h){
  const open = EXPLORE_QUESTS.filter(q=> exploreQuestUsable(q, h)), fresh = open.filter(q=> !h.clr[q.id]);
  const up = fresh.find(q=> q.kind === 'up');
  if(up) return up.id;
  const top = Math.max(...open.map(q=> q.star)), list = open.filter(q=> q.star === top);
  return (list.find(q=> !h.clr[q.id] && q.kind === 'hunt') || list.find(q=> !h.clr[q.id]) || list[0]).id;
}

/* ===== 開く・閉じる ===== */
function openExploreHunt(tab){
  const v = exploreHuntView, h = loadExploreHunt();
  v.tab = tab || 'quest';
  const q = v.sel && exploreFindQuest(v.sel, h);   // 調査依頼は使い切ると消えるので、選んだ物が残っているかも見る
  if(v.sel === undefined || (v.sel && !(q && exploreQuestUsable(q, h)))) v.sel = exploreQuestSuggest(h);
  v.star = huntStarOf(exploreFindQuest(v.sel, h));
  exploreHuntPick = v.sel;
  _eh('exploreHuntOverlay').classList.remove('hidden');
  renderExploreHunt();
}
function closeExploreHunt(){
  _eh('exploreHuntOverlay').classList.add('hidden');
  stageReturn(_eh('exploreHuntStage')); stageReturn(_eh('exploreHuntBStage'));
  renderLobbyExplorePanel();
  if(typeof updateModePickPanels==='function') updateModePickPanels();
}
function renderExploreHunt(){
  const h = loadExploreHunt(), v = exploreHuntView, a = exploreArOf(h);
  _eh('exploreHuntAr').innerHTML = exploreArHtml(a) + `<span class="eh-ar-next">${a.gate ? '昇格の依頼で上へ' : `あと${(a.need - a.have).toLocaleString()}`}</span>`;
  _eh('exploreHuntToken').innerHTML = `<i>狩りの証</i>${h.tokens}`;
  document.querySelectorAll('#exploreHuntTabs button').forEach(b=> b.classList.toggle('active', b.dataset.tab === v.tab));
  for(const t of ['quest','trade','book']) _eh('exploreHunt_' + t).classList.toggle('hidden', v.tab !== t);
  if(v.tab === 'quest') renderHuntQuests(h);
  else if(v.tab === 'trade') renderHuntTrade(h);
  else renderHuntBook(h);
  stageApply();
}
function huntBackdrop(region, color){
  const bg = _eh('exploreHuntBg'), url = region ? `images/explore/region_${region}.webp` : 'images/explore/camp_bg.webp';
  bg.style.setProperty('--bc', color || '#7dffb0');
  if(bg.dataset.url === url) return;
  bg.dataset.url = url; bg.style.backgroundImage = `url(${url})`;
  bg.classList.remove('is-in'); void bg.offsetWidth; bg.classList.add('is-in');
}
/* 中央の舞台。相手1体=動く立体 / 2体以上=立ち姿の絵を奥から並べる / 採集=その土地の素材 */
function huntStage(host, bossIds, cap, crystal){
  const ds = bossIds.map(huntBossDef);
  const art = ds.length === 1 ? `<span class="eh-st-one">${monShotImgTag(ds[0].element, ds[0].skinId)}</span>`
    : ds.map((d, i)=> `<span class="eh-st-img" style="--i:${i}">${monShotImgTag(d.element, d.skinId)}</span>`).join('');
  const cv = stageCanvas();
  if(cv && cv.parentNode === host) cv.remove();   // 借りている立体は消さずに外す(stageLend が入れ直す)
  host.className = `eh-stage n${ds.length}${crystal ? ' is-crystal' : ''}`;
  host.innerHTML = art + (cap || '');
  if(ds.length === 1) stageLend(host, ds[0].element, ds[0].skinId, { act:'roar', spin:true, turn:0.16, yaw:-0.5, variant:crystal ? 'crystal' : null });
  else stageReturn(host);
  fillMonShots();
}

/* ===== 依頼 ===== */
const huntSelBase = ()=> (exploreHuntView.sel || '').replace('!', '');   // 選んでいる依頼(猛者なら末尾の ! を外した id)
function exploreQuestRegion(q){ return !q ? null : q.region || huntBossDef(q.bosses[q.bosses.length - 1]).region; }
// 一覧の1行
function huntQuestRow(q, h, goal){
  const v = exploreHuntView, sp = huntIsSpecial(q), ok = exploreQuestUsable(q, h), n = q.kind === 'weekly' ? (h.wk ? h.wk.c : 0) : h.clr[q.id] || 0;
  const want = ok && goal && exploreQuestMats(q).some(m=> goal.lack.has(m.key));
  const face = q.kind === 'gather' ? `<span class="eh-face is-item">${exploreItemPic(exploreGatherIcon(q.region))}</span>`
    : q.bosses.map(id=>{ const d = huntBossDef(id); return `<span class="eh-face" style="--fc:${d.color}">${exploreBossIconTag(d)}</span>`; }).join('');
  const sub = !ok ? exploreQuestLockText(q) : q.kind === 'survey' ? `★${q.star} ${fmtTime(q.limit)}・力尽き${q.faints}回まで` : exploreQuestGoalText(q);
  const tough = !sp && h.tf[q.id] ? '<i class="is-tough">猛者</i>' : '';
  const tag = q.kind === 'survey' ? `<i class="is-jw">珠×${q.jewels}</i>残り${q.left}回` : `${want ? '<i>◎目標</i>' : ''}${tough}${n ? `達成${n > 1 ? ' ' + n : ''}` : ok ? '未達成' : '🔒'}`;
  return `<button class="eh-quest${huntSelBase() === q.id ? ' is-sel' : ''}${ok ? '' : ' is-lock'}${q.kind === 'up' ? ' is-up' : ''}${q.kind === 'weekly' ? ' is-week' : ''}${q.crystal ? ' is-crystal' : ''}" data-q="${q.id}"><span class="eh-faces n${(q.bosses || [1]).length}">${face}</span>`
    + `<span class="eh-qmain"><b>${q.name}</b><small>${sub}</small></span><span class="eh-qtag${n && !sp ? ' is-done' : ''}">${tag}</span></button>`;
}
function renderHuntQuests(h){
  const v = exploreHuntView, goal = exploreGoalInfo(), sel = v.sel ? exploreFindQuest(v.sel, h) : null, week = exploreWeeklyNow(h);
  // ★の段。まだ開いていない段は、開く条件(AR)を添える。先頭の2つは「自由な探検」と「特別(週替わりと調査依頼)」
  let html = `<button class="eh-star${v.star === 0 ? ' is-sel' : ''}" data-star="0" style="--bc:#7dffb0"><b>自由</b><small>探検</small></button>`
    + `<button class="eh-star${v.star === -1 ? ' is-sel' : ''}${h.wk && h.wk.c ? '' : ' is-new'}" data-star="-1" style="--bc:#6fe6ff"><b>特別</b><small>${h.sv.length ? `調査${h.sv.length}` : '週替わり'}</small></button>`;
  for(let s = 1; s < EXPLORE_STARS.length; s++){
    const B = EXPLORE_BANDS[EXPLORE_STARS[s].band], open = exploreStarOpen(s, h), all = EXPLORE_QUESTS.filter(q=> q.star === s), n = all.filter(q=> h.clr[q.id]).length;
    const up = !open && all.some(q=> exploreQuestUsable(q, h));
    html += `<button class="eh-star${v.star === s ? ' is-sel' : ''}${open || up ? '' : ' is-lock'}${n === all.length ? ' is-full' : ''}" data-star="${s}" style="--bc:${B.color}"><b>★${s}</b>`
      + `<small>${open ? n === all.length ? '制覇' : `${n}/${all.length}` : `AR${EXPLORE_STARS[s].ar}`}</small></button>`;
  }
  _eh('exploreHuntStars').innerHTML = html;
  const free = EXPLORE_BOSSES.filter(b=> !b.questOnly);
  _eh('exploreHuntList').innerHTML = v.star > 0 ? EXPLORE_QUESTS.filter(q=> q.star === v.star).map(q=> huntQuestRow(q, h, goal)).join('')
    : v.star < 0 ? `<div class="eh-lsec">今週の依頼<i>${huntWeekLeft()}</i></div>` + huntQuestRow(week, h, goal)
      + `<div class="eh-lsec">調査依頼<i>${h.sv.length}/${EXPLORE_SURVEY.max}</i></div>`
      + (h.sv.length ? h.sv.slice().reverse().map(x=> huntQuestRow(exploreSurveyQuest(x), h, goal)).join('') : '<div class="eh-lnote">★4以上の依頼を達成すると、自分だけの調査依頼が見つかることがあります。</div>')
    : free.map(b=> `<div class="eh-quest is-info"><span class="eh-faces n1"><span class="eh-face" style="--fc:${b.color}">${exploreBossIconTag(b)}</span></span>`
      + `<span class="eh-qmain"><b>${b.name}</b><small>${exploreRegion(b.region).name}</small></span></div>`).join('');
  // 目標の装備の札
  const gb = _eh('exploreHuntGoal');
  if(goal){
    const lack = goal.rows.find(r=> r.have < r.need);
    gb.innerHTML = `<span class="eh-goal-ico">${exploreGearIconHtml(goal.key, 'is-mini')}</span><span class="eh-qmain"><b>${EXPLORE_GEAR[goal.key].name} ${goal.label}</b>`
      + `<small>${lack ? `${EXPLORE_MATERIALS[lack.key].name} ${lack.have}/${lack.need}` : goal.ok ? '工房で仕上げられます' : 'ゴールドか元の武器が足りません'}</small></span><em>◎</em>`;
  } else gb.innerHTML = `<span class="eh-goal-ico is-none">◎</span><span class="eh-qmain"><b>目標の装備を決める</b><small>必要な素材の依頼に印が付きます</small></span>`;
  gb.classList.toggle('is-ready', !!(goal && goal.ok));
  // 中央
  const B = sel ? EXPLORE_BANDS[EXPLORE_STARS[sel.star].band] : null;
  huntBackdrop(exploreQuestRegion(sel), B && B.color);
  const say = sel ? `<div class="eh-say"><p>「${sel.text}」</p><i>${sel.by}</i></div>` : '';
  const stage = _eh('exploreHuntStage');
  if(!sel) huntStage(stage, free.map(b=> b.id), '');
  else if(sel.kind === 'gather'){
    stageReturn(stage);
    stage.className = 'eh-stage is-gather';
    stage.innerHTML = exploreQuestMats(sel).map((m, i)=> `<span class="eh-st-item" style="--i:${i};--rc:${exploreMaterialColor(m.key)}">${exploreItemPic(m.key)}</span>`).join('') + say;
  } else huntStage(stage, sel.bosses, say, sel.crystal);
  renderHuntDetail(h, sel, goal);
}
function exploreGatherIcon(region){ return { meadow:'meadow_plume', frost:'frost_dew', volcano:'volcano_heart', jungle:'jungle_relic' }[region]; }
function exploreQuestLockText(q){
  if(q.kind === 'up') return `AR${EXPLORE_AR_GATES.find(g=> g.quest === q.id).ar}で受けられます`;
  return EXPLORE_AR_GATES.some(x=> x.ar === EXPLORE_STARS[q.star].ar) ? '昇格の依頼を達成すると開きます' : `AR${EXPLORE_STARS[q.star].ar}で受けられます`;
}
function exploreMatChip(m, goal){
  if(m.jewel) return `<span class="eh-mat is-jw" style="--rc:#6fe6ff">${exploreItemPic('jewel_cloudy')}<span><b>曇り珠</b><small>${m.tag}</small></span></span>`;
  const M = EXPLORE_MATERIALS[m.key], want = goal && goal.lack.has(m.key);
  return `<span class="eh-mat${m.gem ? ' is-gem' : ''}${want ? ' is-want' : ''}" style="--rc:${EXPLORE_RARITY[M.rarity].color}">${exploreItemPic(m.key)}<span><b>${M.name}</b><small>${want ? '◎目標 ' : ''}${m.tag}</small></span></span>`;
}
function renderHuntDetail(h, q, goal){
  const go = _eh('exploreHuntGoBtn'), tb = _eh('exploreHuntToughBtn'), el = _eh('exploreHuntDetail'), ok = !q || exploreQuestUsable(q, h);
  go.disabled = !ok;
  go.textContent = !ok ? '🔒 まだ受けられません' : q ? q.tough ? '猛者に挑む' : 'この依頼で出発' : '自由な探検へ出発';
  go.classList.toggle('is-tough', !!(q && q.tough));
  tb.classList.toggle('hidden', !(ok && q && q.kind === 'hunt'));
  tb.classList.toggle('is-on', !!(q && q.tough)); tb.classList.toggle('is-lock', !!q && !h.clr[q.id]);
  tb.setAttribute('aria-pressed', !!(q && q.tough));
  tb.innerHTML = `<b>猛者</b><small>${q && q.tough ? '選択中' : q && !h.clr[q.id] ? '達成後' : '難しい'}</small>`;
  const mats = `<div class="eh-sec">手に入る素材${q && q.bosses && EXPLORE_STARS[q.star].gem ? '(宝珠は部位破壊でも半分の確率)' : ''}</div><div class="eh-mats">${exploreQuestMats(q).concat(q && q.jewels ? { jewel:true, tag:`必ず${q.jewels}個` } : [], q && q.crystal ? { jewel:true, tag:'部位破壊で+1' } : []).map(m=> exploreMatChip(m, goal)).join('')}</div>`;
  if(!q){
    el.innerHTML = `<div class="eh-d-name" style="--bc:#7dffb0"><em>依頼なし</em>自由な探検</div><div class="eh-d-meta"><span>4つの地域と4体の主</span><span>制限 ${fmtTime(EXPLORE_TIME_LIMIT)}</span></div>`
      + `<div class="eh-d-text">相手も道も自由です。素材を集めて、ビーコンから帰ってください。</div>${mats}`;
    return;
  }
  const S = exploreQuestS(q), B = EXPLORE_BANDS[S.band], n = Math.max(1, (q.bosses || []).length), week = q.kind === 'weekly', first = week ? !(h.wk && h.wk.c) : exploreQuestFresh(q, h), W = EXPLORE_WEEKLY_REWARD;
  const daily = h.day !== new Date().toDateString(), tok = S.token*n + (week && first ? W.tokens : 0);
  const ap = q.kind === 'gather' ? Math.round(S.ap*EXPLORE_AR_ITEM_K) : Math.round(S.ap*n*(q.crystal ? EXPLORE_CRYSTAL.ap : 1));
  const rule = [`制限 ${fmtTime(q.limit)}`]; if(q.faints && q.faints !== EXPLORE_MAX_FAINTS) rule.push(`力尽きは${q.faints}回まで`); if(q.kind === 'survey') rule.push(`残り${q.left}回`); if(week && h.wk && h.wk.t) rule.push(`今週の最短 ${fmtTime(h.wk.t)}`);
  el.innerHTML = `<div class="eh-d-name" style="--bc:${B.color}"><em>★${q.star} ${B.label}${q.kind === 'up' ? '・昇格' : week ? '・今週' : q.kind === 'survey' ? '・調査' : q.tough ? '・猛者' : ''}</em>${q.tough ? exploreQuest(q.id).name : q.name}</div>`
    + `<div class="eh-d-meta"><span>${exploreQuestGoalText(q)}</span>${rule.map(t=> `<span>${t}</span>`).join('')}</div>`
    + (q.crystal ? `<div class="eh-crystal"><b>晶殻個体</b>体の一部が結晶に覆われています。割るまでは硬く、割れば大きく効きます。</div>` : '')
    + (q.tough ? `<div class="eh-toughnote"><b>猛者</b>大型の体力${EXPLORE_TOUGH.hp}倍・攻撃${EXPLORE_TOUGH.dmg}倍。報酬も増加</div>` : '')
    + (daily ? '<div class="eh-daily">今日はじめての達成は、AR経験と狩りの証が2倍</div>' : '')
    + `<div class="eh-rew"><span><small>AR経験</small><b>+${ap}</b></span>${q.kind === 'gather' ? '' : `<span><small>狩りの証</small><b>+${tok}</b></span>`}<span><small>ゴールド</small><b>+${exploreQuestGold(q)}</b></span>`
    + (q.kind === 'survey' ? '' : `<span class="${first ? 'is-first' : 'is-got'}"><small>${week ? '今週はじめて' : '初達成'}</small><b>${first ? week ? `💎${W.dia} 珠${W.jewels}` : `💎${exploreQuestFirstDia(q)}` : '受取済'}</b></span>`) + '</div>' + mats;
  el.scrollTop = 0;
}

/* ===== 交換 ===== 行=主、列=下位・上位・極位・宝珠。選んでから右のボタンで交換する */
function renderHuntTrade(h){
  const stash = loadExploreStash(), v = exploreHuntView, T = ['low','high','apex','gem'], goal = exploreGoalInfo();
  huntBackdrop(null);
  if(!v.trade) v.trade = (goal && [...goal.lack].find(k=> exploreTokenCost(k))) || EXPLORE_BOSS_MATS[EXPLORE_BOSSES[0].id].low;
  _eh('exploreHuntTGrid').innerHTML = `<span></span>` + T.map(t=> `<span class="eh-tcol">${EXPLORE_TIER_LABEL[t]}<small>証${EXPLORE_TOKEN_COST[t]}</small></span>`).join('')
    + EXPLORE_BOSSES.map(b=> `<span class="eh-thead"><span class="eh-face" style="--fc:${b.color}">${exploreBossIconTag(b)}</span><b>${b.name}</b></span>` + T.map(t=>{
        const key = EXPLORE_BOSS_MATS[b.id][t], open = exploreTokenOpen(t, h), can = open && h.tokens >= EXPLORE_TOKEN_COST[t];
        return `<button class="eh-tcell${v.trade === key ? ' is-sel' : ''}${can ? ' is-can' : ''}${open ? '' : ' is-lock'}${goal && goal.lack.has(key) ? ' is-want' : ''}" data-trade="${key}" style="--rc:${exploreMaterialColor(key)}" aria-label="${EXPLORE_MATERIALS[key].name}">${exploreItemPic(key)}<small>${open ? stash[key] || 0 : '🔒'}</small></button>`;
      }).join('')).join('');
  const key = v.trade, M = EXPLORE_MATERIALS[key], c = exploreTokenCost(key), open = exploreTokenOpen(c.tier, h), rar = EXPLORE_RARITY[M.rarity];
  const uses = Object.keys(EXPLORE_GEAR).filter(k=>{ const g = EXPLORE_GEAR[k], s = EXPLORE_GEAR_SETS[g.set]; return !g.root && ((g.mats || {})[key] || (s && s.boss === c.boss)); });
  _eh('exploreHuntTDetail').innerHTML = `<div class="eh-t-top" style="--rc:${rar.color}">${exploreItemPic(key)}<span><small>${rar.label}・${EXPLORE_TIER_LABEL[c.tier]}</small><b>${M.name}</b><i>持っている数 ${stash[key] || 0}</i></span></div>`
    + `<div class="eh-d-text">${M.desc}</div><div class="eh-sec">使う装備</div><div class="eh-uses">${uses.map(k=> `<span>${exploreGearIconHtml(k, 'is-mini')}<small>${exploreGearShortName(k)}</small></span>`).join('')}</div>`
    + `<div class="eh-d-text">狩りの証は、大型を1体倒すごとに 下位1・上位2・極位3 もらえます。</div>`;
  const btn = _eh('exploreHuntTradeBtn');
  btn.disabled = !open || h.tokens < c.cost;
  btn.textContent = !open ? `🔒 ★${c.tier === 'high' ? 4 : 7}で開きます` : h.tokens < c.cost ? `証があと${c.cost - h.tokens}必要` : `証${c.cost}で交換する`;
}

/* ===== 図鑑 ===== 会っていない主は影だけ */
function renderHuntBook(h){
  const v = exploreHuntView;
  if(!v.book || v.book !== 'jewel' && !huntBossDef(v.book)) v.book = (EXPLORE_BOSSES.find(b=> h.book[b.id]) || EXPLORE_BOSSES[0]).id;
  const none = { k:0, br:0, st:0, t:0 };
  _eh('exploreHuntBList').innerHTML = EXPLORE_BOSSES.map(x=>{
    const y = h.book[x.id] || none;
    return `<button class="eh-quest${x.id === v.book ? ' is-sel' : ''}${y.k ? '' : ' is-unk'}" data-book="${x.id}"><span class="eh-faces n1"><span class="eh-face" style="--fc:${x.color}">${exploreBossIconTag(x)}</span></span>`
      + `<span class="eh-qmain"><b>${x.name}</b><small>${y.k ? `討伐 ${y.k}` : '未討伐'}</small></span></button>`;
  }).join('') + `<button class="eh-quest${v.book === 'jewel' ? ' is-sel' : ''}" data-book="jewel"><span class="eh-faces n1"><span class="eh-face is-item" style="--fc:#6fe6ff">${exploreItemPic('jewel_cloudy')}</span></span>`
    + `<span class="eh-qmain"><b>宿し珠</b><small>出る割合と、持っている数</small></span></button>`;
  if(v.book === 'jewel') return renderHuntJewels(h);
  const b = huntBossDef(v.book), m = EXPLORE_BOSS_MATS[b.id], r = h.book[b.id] || none, reg = exploreRegion(b.region);
  huntBackdrop(b.region, b.color);
  huntStage(_eh('exploreHuntBStage'), [b.id], `<div class="eh-say"><p>${b.title}</p></div>`);
  _eh('exploreHuntBStage').classList.toggle('is-unk', !r.k);
  const drop = (t)=>{ const key = m[t], M = EXPLORE_MATERIALS[key];
    const from = { low:'★1〜3 必ず', high:'★4〜6 必ず', apex:'★7〜9 必ず', gem:`★4〜 ${explorePctText(EXPLORE_STARS[4].gem)}  ★9 ${explorePctText(EXPLORE_STARS[9].gem)}` }[t];
    return `<span class="eh-mat${t === 'gem' ? ' is-gem' : ''}" style="--rc:${exploreMaterialColor(key)}">${exploreItemPic(key)}<span><b>${M.name}</b><small>${from}</small></span></span>`; };
  const bq = EXPLORE_QUESTS.filter(q=> q.bosses && q.bosses.length === 1 && q.bosses[0] === b.id && exploreQuestUsable(q, h)).pop();   // いま受けられる、いちばん上の依頼
  const bb = _eh('exploreHuntBGoBtn');
  bb.disabled = !bq; bb.dataset.bq = bq ? bq.id : ''; bb.textContent = bq ? `★${bq.star} この主の依頼へ` : 'まだ依頼がありません';
  _eh('exploreHuntBDetail').innerHTML = `<div class="eh-d-name" style="--bc:${b.color}"><em>${reg.name}</em>${b.name}</div>`
    + `<div class="eh-rew"><span><small>討伐数</small><b>${r.k}</b></span><span><small>最高の★</small><b>${r.st ? '★' + r.st : '―'}</b></span><span><small>最短</small><b>${r.t ? fmtTime(r.t) : '―'}</b></span><span><small>部位破壊</small><b>${r.br}</b></span></div>`
    + `<div class="eh-d-meta"><span>弱点 頭</span><span>壊せる部位 ${b.partName}</span>${b.questOnly ? '<span>依頼でだけ会えます</span>' : ''}</div>`
    + `<div class="eh-sec">落とす素材(宝珠は部位破壊でも、その半分の確率)</div><div class="eh-mats">${['low','high','apex','gem'].map(drop).join('')}</div>`;
}

// 宿し珠の頁: 出る割合はここで公開する(EXPLORE_JEWELS の w から計算)
function exploreJewelText(k){ const J = EXPLORE_JEWELS[k]; return Object.entries(J.fx).map(([f, v])=> `${EXPLORE_GEAR_STATS[f].label}${v > 0 ? '+' : ''}${explorePctText(v)}`).join('・') || (J.skill ? EXPLORE_SKILLS[J.skill].text : ''); }
function renderHuntJewels(h){
  const sum = Object.values(EXPLORE_JEWELS).reduce((s, j)=> s + j.w, 0), stage = _eh('exploreHuntBStage');
  huntBackdrop(null); stageReturn(stage);
  stage.className = 'eh-stage is-jewel'; stage.innerHTML = `${exploreItemPic('jewel_cloudy')}<div class="eh-say"><p>曇り珠は、持ち帰ると磨かれて宿し珠になります</p></div>`;
  _eh('exploreHuntBDetail').innerHTML = `<div class="eh-d-name" style="--bc:#6fe6ff"><em>${Object.keys(h.jw).length}/${Object.keys(EXPLORE_JEWELS).length}種</em>宿し珠</div>`
    + `<div class="eh-d-text">装備を Lv${EXPLORE_JEWEL_SLOTS.join(' と Lv')} まで育てると穴が開き、珠を入れられます。付け外しは自由です。曇り珠は、週替わりの依頼・調査依頼・晶殻個体の部位破壊で手に入ります。</div>`
    + `<div class="eh-mats">${Object.keys(EXPLORE_JEWELS).map(k=>{ const J = EXPLORE_JEWELS[k]; return `<span class="eh-mat" style="--rc:${J.color}">${exploreItemPic('jewel_' + k)}<span><b>${J.name} ×${h.jw[k] || 0}</b><small>${exploreJewelText(k)}</small><small>${explorePctText(J.w/sum)}</small></span></span>`; }).join('')}</div>`;
  const bb = _eh('exploreHuntBGoBtn'); bb.disabled = false; bb.dataset.bq = 'wk'; bb.textContent = '今週の依頼へ';
}

_eh('exploreHuntOverlay').addEventListener('click', (e)=>{
  const t = e.target instanceof Element ? e.target : null, v = exploreHuntView;
  if(!t) return;
  const at = (n)=>{ const x = t.closest(`[data-${n}]`); return x && x.dataset[n]; };
  const tab = at('tab'), star = at('star'), q = at('q'), tr = at('trade'), bk = at('book');
  if(t.closest('#exploreHuntCloseBtn')) return closeExploreHunt();
  if(t.closest('#exploreHuntForgeBtn, #exploreHuntGoal')){
    const g = loadExploreGoal();
    if(g && t.closest('#exploreHuntGoal')) exploreForgeState.sel = g;
    closeExploreHunt(); return openExploreForge();
  }
  if(t.closest('#exploreHuntBGoBtn')){ v.sel = exploreHuntPick = _eh('exploreHuntBGoBtn').dataset.bq; v.star = huntStarOf(exploreFindQuest(v.sel)); v.tab = 'quest'; return renderExploreHunt(); }
  if(t.closest('#exploreHuntGoBtn')) return exploreHuntGo();
  if(t.closest('#exploreHuntToughBtn')){
    const base = huntSelBase();
    if(!loadExploreHunt().clr[base]) return pushToast('この依頼を一度達成すると、猛者に挑めます');
    v.sel = v.sel === base ? base + '!' : base;
  }
  else if(t.closest('#exploreHuntTradeBtn')){
    if(!exploreTokenTrade(v.trade)) return;
    playSe('expForgeDone'); pushToast(`${EXPLORE_MATERIALS[v.trade].name}と交換しました`);
  }
  else if(tab) v.tab = tab;
  else if(tr) v.trade = tr;
  else if(bk) v.book = bk;
  else if(star){
    v.star = +star;
    const h = loadExploreHunt(), list = EXPLORE_QUESTS.filter(x=> x.star === v.star);
    v.sel = v.star < 0 ? 'wk' : v.star ? (list.find(x=> exploreQuestUsable(x, h) && !h.clr[x.id]) || list.find(x=> exploreQuestUsable(x, h)) || list[0]).id : null;
    _eh('exploreHuntList').scrollTop = 0;
  }
  else if(q) v.sel = q;
  else return;
  if(!v.sel || exploreQuestUsable(exploreFindQuest(v.sel), loadExploreHunt())) exploreHuntPick = v.sel;
  renderExploreHunt();
});
function exploreHuntGo(){
  if(joinInProgress || !game.selectedElement) return;
  joinInProgress = true;
  exploreHuntPick = exploreHuntView.sel;
  closeExploreHunt();
  requestFullscreenSafe(); requestOrientationLockSafe();
  exploreStart();
}

/* ===== 工房: 宿し珠の付け替えとシリーズの力(#exploreForgeJewel。詳細の欄に重ねる) =====
   exploreForgeState.jewel = 開いている穴の番号(null=閉じている)。穴の数と付け外しの決まりは explore_hunt.js */
function exploreJewelHole(key, i, gear){   // 穴1つの見た目 { cls, html }
  const n = gear.owned.includes(key) ? exploreGearSlotsOf(key, gear.lv[key]) : 0, j = (gear.jw[key] || [])[i];
  return i >= n ? { cls:'is-lock', html:'' } : j ? { cls:'is-on', html:exploreItemPic('jewel_' + j) } : { cls:'', html:'' };
}
function exploreJewelBtnHtml(key, gear){
  const holes = exploreGearLvMax(key) < EXPLORE_GEAR_LV_MAX ? [] : EXPLORE_JEWEL_SLOTS;
  const free = holes.length && gear.owned.includes(key) && (gear.jw[key] || []).length < exploreGearSlotsOf(key, gear.lv[key]) && Object.keys(exploreJewelFree(loadExploreHunt(), gear)).length;
  return `<button class="exf-jw-btn${free ? ' is-new' : ''}" id="exploreForgeJewelBtn">${holes.length ? `<span>${holes.map((_, i)=>{ const o = exploreJewelHole(key, i, gear); return `<i class="exf-hole ${o.cls}">${o.html}</i>`; }).join('')}</span>` : ''}<small>${holes.length ? '珠と力' : 'セット'}</small></button>`;
}
function renderForgeJewels(key, gear){
  const el = _eh('exploreForgeJewel'), at = exploreForgeState.jewel, g = EXPLORE_GEAR[key];
  el.classList.toggle('hidden', at == null);
  if(at == null){ el.innerHTML = ''; return; }
  const h = loadExploreHunt(), free = exploreJewelFree(h, gear), own = gear.owned.includes(key), n = own ? exploreGearSlotsOf(key, gear.lv[key]) : 0, inn = gear.jw[key] || [];
  const holes = exploreGearLvMax(key) < EXPLORE_GEAR_LV_MAX ? [] : EXPLORE_JEWEL_SLOTS, set = EXPLORE_GEAR_SETS[g.set] || { bonus:[] };
  const nIf = EXPLORE_GEAR_SLOTS.filter(s=> { const k = s.id === g.slot ? key : gear.equip[s.id]; return k && EXPLORE_GEAR[k].set === g.set; }).length;
  const slots = holes.map((lv, i)=>{ const o = exploreJewelHole(key, i, gear), J = EXPLORE_JEWELS[inn[i]];
    return `<button class="exf-jw-slot${i === at && i < n ? ' is-sel' : ''} ${o.cls}" data-hole="${i}"${i < n ? '' : ' disabled'}><i class="exf-hole ${o.cls}">${o.html}</i><span><b>${J ? J.name : i < n ? '空き' : `Lv${lv}で開く`}</b><small>${J ? exploreJewelText(inn[i]) : i < n ? '珠を選んで入れる' : own ? '強化で開きます' : '作って育てると開きます'}</small></span></button>`; }).join('');
  const list = Object.keys(EXPLORE_JEWELS).filter(k=> h.jw[k]).map(k=>{ const J = EXPLORE_JEWELS[k], c = free[k] || 0;
    return `<button class="exf-jw-row" data-jewel="${k}" style="--rc:${J.color}"${n && c ? '' : ' disabled'}>${exploreItemPic('jewel_' + k)}<span><b>${J.name}</b><small>${exploreJewelText(k)}</small></span><em>${c}<small>/${h.jw[k]}</small></em></button>`; }).join('');
  el.innerHTML = `<div class="exf-jw-head"><b>${exploreGearShortName(key)}</b><button class="exf-jw-close" data-jwclose="1">戻る</button></div>`
    + (holes.length ? `<div class="exf-jw-slots">${slots}</div>` : '')
    + `<div class="exf-jw-list">${inn[at] ? `<button class="exf-jw-row is-off" data-jewel=""><span><b>${EXPLORE_JEWELS[inn[at]].name}を外す</b></span></button>` : ''}${list || (holes.length ? '<div class="exf-jw-note">宿し珠はまだありません。週替わりの依頼、調査依頼、晶殻個体の部位破壊で手に入ります。</div>' : '')}`
    + set.bonus.map(b=>{ const S = b.skill && EXPLORE_SKILLS[b.skill]; return `<div class="exf-jw-pow${nIf >= b.n ? ' is-on' : ''}"><b>${set.name} ${b.n}つ${nIf >= b.n ? '' : `(あと${b.n - nIf})`}</b>${exploreGearFxText(b.fx, false)}${S ? `<span>「${S.name}」${S.text}</span>` : ''}</div>`; }).join('') + '</div>';
}
_eh('exploreForgeDetail').addEventListener('click', (e)=>{
  const t = e.target instanceof Element ? e.target.closest('button') : null, S = exploreForgeState, key = S.sel;
  if(!t || S.busy || !(t.id === 'exploreForgeJewelBtn' || t.closest('#exploreForgeJewel'))) return;
  if(t.id === 'exploreForgeJewelBtn') S.jewel = Math.max(0, Math.min((loadExploreGear().jw[key] || []).length, exploreGearSlotsOf(key, loadExploreGear().lv[key]) - 1));
  else if(t.dataset.jwclose) S.jewel = null;
  else if(t.dataset.hole) S.jewel = +t.dataset.hole;
  else if(t.dataset.jewel != null){
    if(!exploreSetJewel(key, S.jewel, t.dataset.jewel || null)) return;
    playSe('expForgeDone');
    const gear = loadExploreGear(); if(t.dataset.jewel) S.jewel = Math.min((gear.jw[key] || []).length, exploreGearSlotsOf(key, gear.lv[key]) - 1);   // 次の空きへ
  }
  renderExploreForge();
});

/* ===== 結果画面: AR の伸び・依頼の報酬・新しく受けられる依頼 =====
   棒は前の値から伸ばす(上がったときは満ちてから次の段の値へ)。--f=始まり --t=終わり(%) */
// 失敗したとき: 討伐までの線(今回・これまでの最高・討伐)
function huntNearHtml(n){
  if(!n) return '';
  const note = !n.best ? '' : n.now > n.best ? `最高を${n.now - n.best}%更新` : `最高 あと${100 - n.best}%`;
  return `<span class="eh-near${n.best && n.now > n.best ? ' is-up' : ''}"><b>討伐まで あと${100 - n.now}%</b><span class="eh-near-bar"><i style="width:${n.now}%"></i>${n.best ? `<em style="left:${n.best}%"></em>` : ''}</span><small>${note || '討伐'}</small></span>`;
}
function exploreHuntResultHtml(r){
  if(!r) return '';
  const up = r.to.ar > r.from.ar, pct = (a)=> Math.min(100, Math.round(a.have/a.need*100)), tags = [];
  if(r.jewels && r.jewels.length) tags.push(`<span class="is-jw">曇り珠${r.jewels.length} → ${Object.entries(r.jewels.reduce((o, k)=> (o[k] = (o[k] || 0) + 1, o), {})).map(([k, n])=> `${exploreItemPic('jewel_' + k)}${r.jewels.length < 3 ? EXPLORE_JEWELS[k].name : ''}${n > 1 ? '×' + n : ''}`).join(' ')}</span>`);
  if(r.first) tags.push(`<span class="is-dia">${r.quest === 'wk' ? '今週はじめて' : r.tough ? '猛者の初達成' : '初達成'} 💎+${r.dia}</span>`);
  if(r.daily) tags.push('<span class="is-best">今日はじめて 2倍</span>');
  if(r.survey) tags.push(`<span class="is-open">調査依頼「${exploreSurveyQuest(r.survey).name}」を発見</span>`);
  if(r.run) tags.push(r.run.lost ? `<span class="is-lost">連戦に失敗 上乗せ${r.run.n ? `(${r.run.n}体分)` : ''}なし</span>` : `<span class="is-best">連戦${r.run.n}体 AR+${r.run.pts}</span>`);
  if(r.tokens) tags.push(`<span>狩りの証 +${r.tokens}</span>`);
  if(r.best.length) tags.push(`<span class="is-best">最短記録</span>`);
  if(r.first && r.done && r.kind === 'hunt' && !r.tough) tags.push('<span class="is-tough">猛者に挑めます</span>');
  if(r.opened.length) tags.push(`<span class="is-open">新しい依頼 ${r.opened.length}件</span>`);
  else if(r.to.gate) tags.push(`<span class="is-open">昇格の依頼が開きました</span>`);
  const g = exploreGoalInfo(), row = g && (g.rows.find(x=> x.have < x.need) || g.rows[0]);
  if(row) tags.push(`<span class="is-goal">◎目標 ${EXPLORE_MATERIALS[row.key].name} ${row.have}/${row.need}</span>`);
  return `<span class="eh-ar eh-r-ar${up ? ' is-up' : ''}"><span class="eh-ar-n"><i>AR</i>${r.to.ar}</span><span class="eh-ar-bar"><i style="--f:${pct(r.from)}%;--t:${pct(r.to)}%"></i></span>`
    + `<span class="eh-ar-next">${up ? `<b>AR${r.from.ar} → ${r.to.ar}</b>` : `+${r.pts}`}</span></span><span class="eh-rtags">${tags.join('')}</span>${huntNearHtml(r.near)}`;
}
