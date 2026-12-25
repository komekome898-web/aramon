/* =====================================================================
   探検の「狩りの受付」画面(#exploreHuntOverlay)― 依頼 / 素材の交換 / 図鑑
   ・決まりと数字は data.js、進み具合は explore_hunt.js。ここは並べて選ばせるだけ
   ・選んだ依頼(exploreHuntPick)は、1人の出発でも、部屋を作るときでも使う
   ・R1 箱は画面から決める(画面いっぱい)。R2 送れるのは★の列・依頼の一覧・右の説明・交換と図鑑の一覧だけ。
     見出し・タブ・出発は外。R3 縦が足りないときに削る順: 相手の絵(縮む) → 依頼文(指で送る)。報酬と操作は削らない
   ===================================================================== */
const exploreHuntView = { tab:'quest', star:null, sel:undefined };
const _eh = (id)=> document.getElementById(id);
// 次に薦める依頼: 受けられる中で、まだ達成していない昇格 → いちばん上の★の未達成 → いちばん上の★
function exploreQuestSuggest(h){
  const open = EXPLORE_QUESTS.filter(q=> exploreQuestUsable(q, h)), fresh = open.filter(q=> !h.clr[q.id]);
  const up = fresh.find(q=> q.kind === 'up');
  if(up) return up.id;
  const top = Math.max(...open.map(q=> q.star)), list = open.filter(q=> q.star === top);
  return (list.find(q=> !h.clr[q.id] && q.kind === 'hunt') || list.find(q=> !h.clr[q.id]) || list[0]).id;
}
function openExploreHunt(tab){
  const v = exploreHuntView, h = loadExploreHunt();
  v.tab = tab || 'quest';
  if(v.sel === undefined || (v.sel && !exploreQuestUsable(exploreQuest(v.sel), h))) v.sel = exploreQuestSuggest(h);
  v.star = v.sel ? exploreQuest(v.sel).star : 0;
  exploreHuntPick = v.sel;
  _eh('exploreHuntOverlay').classList.remove('hidden');
  renderExploreHunt();
  const on = _eh('exploreHuntStars').querySelector('.is-sel');
  if(on) _eh('exploreHuntStars').scrollTop = Math.max(0, on.offsetTop - on.offsetHeight*2);
}
function closeExploreHunt(){
  _eh('exploreHuntOverlay').classList.add('hidden');
  renderLobbyExplorePanel();
  if(typeof updateModePickPanels==='function') updateModePickPanels();
}
function renderExploreHunt(){
  const h = loadExploreHunt(), v = exploreHuntView, a = exploreArOf(h);
  _eh('exploreHuntAr').innerHTML = exploreArHtml(a) + `<span class="eh-ar-next">${a.gate ? '昇格の依頼で上へ' : `あと${(a.need - a.have).toLocaleString()}`}</span>`;
  _eh('exploreHuntToken').innerHTML = `<i>狩りの証</i>${h.tokens}`;
  document.querySelectorAll('#exploreHuntTabs button').forEach(b=> b.classList.toggle('active', b.dataset.tab === v.tab));
  for(const t of ['quest','trade','book']) _eh('exploreHunt_' + t).classList.toggle('hidden', v.tab !== t);
  if(v.tab === 'quest') renderHuntQuests(h, a);
  else if(v.tab === 'trade') renderHuntTrade(h);
  else renderHuntBook(h);
}
function renderHuntQuests(h, a){
  const v = exploreHuntView;
  // ★の列。まだ開いていない段は、開く条件を添える
  let html = `<button class="eh-star${v.star === 0 ? ' is-sel' : ''}" data-star="0" style="--bc:#7dffb0"><b>自由</b><small>探検</small></button>`;
  for(let s = 1; s < EXPLORE_STARS.length; s++){
    const B = EXPLORE_BANDS[EXPLORE_STARS[s].band], open = exploreStarOpen(s, h), all = EXPLORE_QUESTS.filter(q=> q.star === s);
    html += `<button class="eh-star${v.star === s ? ' is-sel' : ''}${open ? '' : ' is-lock'}" data-star="${s}" style="--bc:${B.color}"><b>★${s}</b>`
      + `<small>${open ? `${B.label} ${all.filter(q=> h.clr[q.id]).length}/${all.length}` : `AR${EXPLORE_STARS[s].ar}`}</small></button>`;
  }
  _eh('exploreHuntStars').innerHTML = html;
  const list = v.star ? EXPLORE_QUESTS.filter(q=> q.star === v.star) : [];
  _eh('exploreHuntList').innerHTML = v.star ? list.map(q=>{
    const ok = exploreQuestUsable(q, h), n = h.clr[q.id] || 0;
    const faces = q.kind === 'gather' ? `<span class="eh-face is-item">${exploreItemPic(exploreGatherIcon(q.region))}</span>`
      : q.bosses.map(id=>{ const d = EXPLORE_BOSSES.find(b=> b.id === id); return `<span class="eh-face" style="--bc:${d.color}">${exploreBossIconTag(d)}</span>`; }).join('');
    return `<button class="eh-quest${v.sel === q.id ? ' is-sel' : ''}${ok ? '' : ' is-lock'}${q.kind === 'up' ? ' is-up' : ''}" data-q="${q.id}"><span class="eh-faces n${(q.bosses || [1]).length}">${faces}</span>`
      + `<span class="eh-qmain"><b>${q.name}</b><small>${ok ? exploreQuestGoalText(q) : exploreQuestLockText(q)}</small></span>`
      + `<span class="eh-qtag${n ? ' is-done' : ''}">${n ? '達成' : ok ? '未達成' : '🔒'}</span></button>`;
  }).join('') : `<div class="eh-free">4つの地域と4体の主が、すべて待っています。時間の中で好きなように歩き、素材を集めて、ビーコンから帰ってください。<br><br>依頼を受けると、狙った相手だけがいるフィールドへ出ます。★が上がるほど手ごわく、よい素材が出ます。</div>`;
  renderHuntDetail(h);
}
function exploreGatherIcon(region){ return { meadow:'meadow_plume', frost:'frost_dew', volcano:'volcano_heart', jungle:'jungle_relic' }[region]; }
function exploreQuestLockText(q){
  if(q.kind === 'up') return `AR${EXPLORE_AR_GATES.find(g=> g.quest === q.id).ar}で受けられます`;
  const g = EXPLORE_AR_GATES.find(x=> x.ar === EXPLORE_STARS[q.star].ar);
  return g ? `昇格の依頼を達成すると受けられます` : `AR${EXPLORE_STARS[q.star].ar}で受けられます`;
}
function exploreMatChip(key, tag, cls){
  const m = EXPLORE_MATERIALS[key], r = EXPLORE_RARITY[m.rarity];
  return `<span class="eh-mat ${cls || ''}" style="--rc:${r.color}">${exploreItemPic(key)}<span><b>${m.name}</b><small>${tag}</small></span></span>`;
}
const explorePctText = (p)=> `${+(p*100).toFixed(1)}%`;
function renderHuntDetail(h){
  const v = exploreHuntView, q = v.sel ? exploreQuest(v.sel) : null, go = _eh('exploreHuntGoBtn'), el = _eh('exploreHuntDetail');
  const ok = !q || exploreQuestUsable(q, h);
  go.disabled = !ok;
  go.textContent = !ok ? '🔒 まだ受けられません' : q ? 'この依頼で出発' : '自由な探検へ出発';
  if(!q){
    el.innerHTML = `<div class="eh-d-name">自由な探検</div><div class="eh-d-meta"><span>制限 ${fmtTime(EXPLORE_TIME_LIMIT)}</span><span>主 4体</span></div>`
      + `<div class="eh-d-text">相手も道も自由です。4体の主の下位の素材と、各地の素材が手に入ります。</div>`
      + `<div class="eh-sec">手に入る素材</div><div class="eh-mats">${EXPLORE_BOSSES.map(b=> exploreMatChip(EXPLORE_BOSS_MATS[b.id].low, b.name)).join('')}</div>`;
    return;
  }
  const S = EXPLORE_STARS[q.star], B = EXPLORE_BANDS[S.band], n = Math.max(1, (q.bosses || []).length), first = !h.clr[q.id];
  const mats = q.kind === 'gather'
    ? Object.keys(EXPLORE_MATERIALS).filter(k=> EXPLORE_MATERIALS[k].region === q.region).map(k=> exploreMatChip(k, '補給箱・野生'))
    : q.bosses.flatMap(id=>{
        const m = EXPLORE_BOSS_MATS[id], d = EXPLORE_BOSSES.find(b=> b.id === id);
        return [exploreMatChip(m[S.band], `${d.name} 必ず`), ...(S.gem ? [exploreMatChip(m.gem, `討伐${explorePctText(S.gem)}・${d.partName || '部位'}破壊${explorePctText(S.gem/2)}`, 'is-gem')] : [])];
      });
  const ap = q.kind === 'gather' ? Math.round(S.ap*EXPLORE_AR_ITEM_K) : S.ap*n;
  el.innerHTML = `<div class="eh-d-name" style="--bc:${B.color}"><em>★${q.star} ${B.label}</em>${q.name}</div>`
    + `<div class="eh-d-meta"><span>${exploreQuestGoalText(q)}</span><span>制限 ${fmtTime(q.limit)}</span></div>`
    + `<div class="eh-d-text">「${q.text}」<i>${q.by}</i></div>`
    + `<div class="eh-rew"><span><small>AR経験</small><b>+${ap}</b></span>${q.kind === 'gather' ? '' : `<span><small>狩りの証</small><b>+${S.token*n}</b></span>`}<span><small>ゴールド</small><b>+${EXPLORE_QUEST_GOLD_K*q.star*n}</b></span>`
    + `<span class="${first ? 'is-first' : 'is-got'}"><small>はじめての達成</small><b>${first ? `💎${EXPLORE_QUEST_FIRST_DIA[S.band]}` : '受取済'}</b></span></div>`
    + `<div class="eh-sec">手に入る素材</div><div class="eh-mats">${mats.join('')}</div>`;
  el.scrollTop = 0;
}
/* 交換: 行=主、列=下位・上位・極位・宝珠 */
function renderHuntTrade(h){
  const stash = loadExploreStash(), T = [['low','下位'],['high','上位'],['apex','極位'],['gem','宝珠']];
  _eh('exploreHunt_trade').innerHTML = `<div class="eh-note">大型を倒すたびに狩りの証が貯まります(下位1・上位2・極位3)。運に恵まれない素材は、証と交換できます。</div><div class="eh-tgrid">`
    + EXPLORE_BOSSES.map(b=> `<span class="eh-thead" style="--bc:${b.color}"><span class="eh-face">${exploreBossIconTag(b)}</span>${b.name}</span>` + T.map(([t, label])=>{
        const key = EXPLORE_BOSS_MATS[b.id][t], m = EXPLORE_MATERIALS[key], open = exploreTokenOpen(t, h), can = open && h.tokens >= EXPLORE_TOKEN_COST[t];
        return `<button class="eh-tcell${can ? ' is-can' : ''}${open ? '' : ' is-lock'}" data-trade="${key}" ${can ? '' : 'disabled'} style="--rc:${EXPLORE_RARITY[m.rarity].color}">${exploreItemPic(key)}<span><b>${m.name}</b>`
          + `<small>${open ? `所持${stash[key] || 0} ・ 証${EXPLORE_TOKEN_COST[t]}` : `★${t === 'high' ? 4 : 7}で解放`}</small></span></button>`;
      }).join('')).join('') + '</div>';
}
/* 図鑑: 主ごとの記録と、段ごとの落とし物 */
function renderHuntBook(h){
  _eh('exploreHunt_book').innerHTML = EXPLORE_BOSSES.map(b=>{
    const r = h.book[b.id] || { k:0, br:0, st:0, t:0 }, m = EXPLORE_BOSS_MATS[b.id], met = r.k > 0;
    const row = (k, tag)=>{ const M = EXPLORE_MATERIALS[k]; return `<span class="eh-brow" style="--rc:${EXPLORE_RARITY[M.rarity].color}">${exploreItemPic(k)}<b>${M.name}</b><small>${tag}</small></span>`; };
    return `<div class="eh-book${met ? '' : ' is-new'}" style="--bc:${b.color}"><div class="eh-b-face">${exploreBossIconTag(b)}</div><div class="eh-b-name">${b.name}<small>${exploreRegion(b.region).name}</small></div>`
      + `<div class="eh-b-rec"><span>討伐<b>${r.k}</b></span><span>最高<b>${r.st ? '★' + r.st : '―'}</b></span><span>最短<b>${r.t ? fmtTime(r.t) : '―'}</b></span><span>${b.partName}破壊<b>${r.br}</b></span></div>`
      + `<div class="eh-b-mats">${row(m.low, '下位')}${row(m.high, '上位')}${row(m.apex, '極位')}${row(m.gem, `${explorePctText(EXPLORE_STARS[4].gem)}〜${explorePctText(EXPLORE_STARS[9].gem)}`)}</div></div>`;
  }).join('');
}
_eh('exploreHuntOverlay').addEventListener('click', (e)=>{
  const t = e.target instanceof Element ? e.target : null, v = exploreHuntView;
  if(!t) return;
  const tab = t.closest('[data-tab]'), star = t.closest('[data-star]'), q = t.closest('[data-q]'), tr = t.closest('[data-trade]');
  if(t.closest('#exploreHuntCloseBtn')) return closeExploreHunt();
  if(t.closest('#exploreHuntForgeBtn')){ closeExploreHunt(); return openExploreForge(); }
  if(tab){ v.tab = tab.dataset.tab; return renderExploreHunt(); }
  if(star){
    v.star = +star.dataset.star;
    const h = loadExploreHunt(), list = EXPLORE_QUESTS.filter(x=> x.star === v.star);
    v.sel = v.star ? (list.find(x=> exploreQuestUsable(x, h) && !h.clr[x.id]) || list.find(x=> exploreQuestUsable(x, h)) || list[0]).id : null;
  } else if(q) v.sel = q.dataset.q;
  else if(tr){
    const key = tr.dataset.trade;
    if(!exploreTokenTrade(key)) return;
    playSe('expForgeDone'); pushToast(`${EXPLORE_MATERIALS[key].name}と交換しました`);
    return renderExploreHunt();
  } else if(t.closest('#exploreHuntGoBtn')) return exploreHuntGo();
  else return;
  if(!v.sel || exploreQuestUsable(exploreQuest(v.sel), loadExploreHunt())) exploreHuntPick = v.sel;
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
/* 結果画面: AR の伸び・依頼の報酬・新しく受けられる依頼 */
function exploreHuntResultHtml(r){
  if(!r) return '';
  const up = r.to.ar > r.from.ar, tags = [];
  if(r.first) tags.push(`<span class="is-dia">はじめての達成 💎+${r.dia}</span>`);
  if(r.tokens) tags.push(`<span>狩りの証 +${r.tokens}</span>`);
  if(r.best.length) tags.push(`<span class="is-best">最短記録を更新</span>`);
  if(r.opened.length) tags.push(`<span class="is-open">新しい依頼 ${r.opened.length}件</span>`);
  else if(r.to.gate) tags.push(`<span class="is-open">昇格の依頼を受けられます</span>`);
  return `<span class="eh-ar${up ? ' is-up' : ''}">${exploreArHtml(r.to)}<span class="eh-ar-next">${up ? `AR${r.from.ar}→${r.to.ar}` : `+${r.pts}`}</span></span><span class="eh-rtags">${tags.join('')}</span>`;
}
