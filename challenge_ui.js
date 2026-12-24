/* =====================================================================
   毎週の挑戦の画面。遊びの決まり・記録・リンクは challenge.js が持ち、ここは見せ方だけ。
   画面は4つ: 挑戦の画面(#challengeOverlay)/ 結果(#challengeResult)/
   リンクから来た人の入口(#titleChallenge)/ おかえりの札(#comebackPopup)。
   challenge.js が無い・期間外のときは、入口ごと出ない。
===================================================================== */
const CHG_ROW_MS = 420, CHG_COUNT_MS = 380;   // 結果の1行を出す間隔 / 数字が積み上がる長さ
let chgFromTitle = false;   // リンクから来て、ロビーを通らずに始めた(戻るときに初回の案内などを出す)
let chgWeek = null;         // いま見ている週
let chgTick = 0, chgResultTimers = [], chgResultFinish = null;

function chgInfo(week){ return typeof challengeInfo === 'function' ? challengeInfo(week) : null; }
const chgNum = n=> Number(n || 0).toLocaleString();
const chgMapKey = key=> String(key || 'wild').replace(REAL_MAP_SUFFIX, '');
const chgMapFile = key=> `images/map_${chgMapKey(key)}_l.jpg`;
const chgMapArt = key=> `url("${chgMapFile(key)}")`;
const chgMapLabel = key=> (MAPS[key] || MAPS[chgMapKey(key)] || MAPS.wild).label;
const chgMonName = el=> ELEMENTS[el] ? ELEMENTS[el].label : el;
function chgLeftText(endsAt){
  const m = Math.max(0, Math.floor((new Date(endsAt) - Date.now())/60000)), d = Math.floor(m/1440), h = Math.floor(m/60) % 24;
  return d ? `残り ${d}日${h}時間` : h ? `残り ${h}時間${m % 60}分` : `残り ${m % 60}分`;
}
// 目標の一覧から、まだ届いていない最初の1つ
function chgNextGoal(week){ return challengeGoals(week).find(g=> !g.done) || null; }
function chgFreeReady(){ return typeof freeGachaReady === 'function' && freeGachaReady(); }

/* ===== ロビーの入口(左メニューのタイル)と、ガチャの無料の印 ===== */
function updateChallengeEntry(){
  const info = chgInfo(), btn = document.getElementById('openChallengeBtn'), on = !!(info && info.open);
  if(btn.classList.contains('hidden') === on){ btn.classList.toggle('hidden', !on); updateForgeTile(); updateLobbyMenuRows(); }
  if(on){ const m = challengeMine(info.week); document.getElementById('challengePop').textContent = m && m.runs ? `最高 ${chgNum(m.best)}点` : '今週はまだ'; }
  updateFreeGachaMark();
}
function updateFreeGachaMark(){
  const free = chgFreeReady();
  document.getElementById('gachaFreeDot').classList.toggle('hidden', !free);
  // 無料があるうちは「1回」の場所に出す(ボタンが3つ並ぶとカウンターに重なる)
  document.getElementById('gachaFreeBtn').classList.toggle('hidden', !free);
  document.getElementById('gachaSingleBtn').classList.toggle('hidden', free);
}
// 今日の無料ガチャ。使った印は challenge.js、抽選と演出はいつものガチャが受け持つ
function playFreeGacha(){
  if(gachaAnim.phase !== 'idle') return;
  if(!chgFreeReady() || !drawFreeGacha()){ pushToast('今日の無料ガチャは引き終わっています'); updateFreeGachaMark(); return; }
  updateFreeGachaMark();
  doGacha(1, { free:true });
}

/* ===== 挑戦の画面 ===== */
function openChallengeScreen(week){
  const info = chgInfo(week);
  if(!info){ pushToast('いまは挑戦できません'); return; }
  chgWeek = info.week;
  lobbyOpenOverlay('challengeOverlay');
  renderChallenge(info);
  stageLend(document.getElementById('chgStage'), info.element, null, { spin:true, act:'roar', turn:0.12, yaw:-0.35, tall:true });
  clearInterval(chgTick);
  chgTick = setInterval(()=>{
    if(document.getElementById('challengeOverlay').classList.contains('hidden')){ clearInterval(chgTick); return; }
    document.getElementById('chgLeft').textContent = chgLeftText(info.endsAt);
  }, 20000);
}
function closeChallengeScreen(){
  clearInterval(chgTick);
  lobbyCloseOverlay('challengeOverlay');
  stageReturn(document.getElementById('chgStage'));
}
function renderChallenge(info){
  const mine = challengeMine(info.week) || { best:0, runs:0 }, goals = challengeGoals(info.week), next = goals.find(g=> !g.done);
  document.getElementById('challengeOverlay').style.setProperty('--chg-bg', chgMapArt(info.mapKey));
  document.getElementById('chgTitle').textContent = info.title || '';
  document.getElementById('chgLeft').textContent = info.isCurrent ? chgLeftText(info.endsAt) : '終わった週';
  document.getElementById('chgPlate').innerHTML = `<b>${chgMonName(info.element)}</b><span>${chgMapLabel(info.mapKey)}</span><small>全員が同じ強さで戦います</small>`;
  document.getElementById('chgMine').innerHTML = `<small>自分の最高</small><b>${mine.runs ? chgNum(mine.best) : '—'}<em>点</em></b><i>${mine.runs ? `${mine.runs}回 挑戦` : 'まだ挑戦していません'}</i>`;
  document.getElementById('chgGoals').innerHTML = goals.map((g, i)=> `<div class="chg-goal${g.done ? ' is-done' : g === next ? ' is-next' : ''}">
    <small>${g.done ? '達成' : `目標${i + 1}`}</small><b>${g.need > 1 ? `${chgNum(g.need)}<em>点</em>` : '1<em>回</em>'}</b><span>${rewardParts(g.reward).join(' ')}</span>
    <div class="chg-bar"><i style="width:${g.done ? 100 : Math.min(100, mine.best/g.need*100).toFixed(1)}%"></i></div></div>`).join('');
  document.getElementById('chgFoes').innerHTML = `<small>相手</small>${(info.foes || []).map(f=> monShotImgTag(f.element || f, null)).join('')}`;
  document.getElementById('chgGoBtn').disabled = !info.open;
  fillMonShots(0);
  renderChallengeRanking(info.week);
}
async function renderChallengeRanking(week){
  const box = document.getElementById('chgRankList'), me = document.getElementById('chgRankMe');
  me.textContent = '';
  const msg = t=>{ box.innerHTML = `<div class="chg-rank-msg">${t}</div>`; };
  msg('読み込み中…');
  let rows = null;
  try{ rows = await challengeRanking(week); }catch(err){ console.warn('挑戦の順位を読めませんでした', err); }
  if(chgWeek !== week) return;
  if(!rows){ msg('順位を読み込めませんでした'); return; }
  if(!rows.length){ msg('まだ記録がありません。最初の1人になれます'); return; }
  box.innerHTML = rows.map((r, i)=> `<div class="chg-rank-row${r.me ? ' is-me' : ''}${i < 3 ? ` is-top${i+1}` : ''}"><i>${i+1}</i><span>${rankEscape(r.name)}</span><b>${chgNum(r.score)}</b></div>`).join('');
  const at = rows.findIndex(r=> r.me); me.textContent = at >= 0 ? `自分 ${at + 1}位` : '';
}
function goChallenge(week){
  closeChallengeScreen();
  startChallenge(week);
}

/* ===== 結果 =====
   通常の結果画面の上に重ねる。押すと数字が一気に出そろう */
// ui.js の showResultNow(挑戦のとき)から呼ばれる
function openChallengeResult(r = challengeResult()){
  if(!r) return;
  const info = chgInfo(r.week), ov = document.getElementById('challengeResult'), $ = id=> document.getElementById(id);
  const target = r.target > 0 ? r.target : 0, good = r.isBest || r.beat;
  ov.style.setProperty('--chg-bg', chgMapArt(info.mapKey));
  ov.dataset.tone = good ? 'good' : 'plain';
  $('chrHead').textContent = target ? (r.beat ? 'この点をこえた！' : '挑戦の結果') : r.isBest ? '最高点を更新！' : '挑戦の結果';
  $('chrRows').innerHTML = r.rows.map(x=> `<div class="chr-row"><span>${x.label}</span><small>${x.val}</small><b>+${chgNum(x.pt)}</b></div>`).join('');
  $('chrTarget').innerHTML = target ? `<span>目標 ${chgNum(target)}点</span><b>${r.beat ? `${chgNum(r.score - target)}点 上回った` : `あと ${chgNum(target - r.score)}点`}</b>` : '';
  $('chrBest').innerHTML = r.isBest ? '<b>自己最高</b>' : `自分の最高 <b>${chgNum(r.best)}</b>点`;
  const got = (r.gained || []).flatMap(g=> rewardParts(g.reward || g)), n = r.nextGoal;
  $('chrGained').innerHTML = got.length ? `<small>目標の報酬</small>${got.map(x=> `<span>${x}</span>`).join('')}` : '';
  $('chrNext').innerHTML = !info.isCurrent ? '<div><span>終わった週なので、点だけが残ります</span></div>' : n ? `<div><span>次の目標 <b>${chgNum(n.need)}点</b></span><small>${rewardParts(n.reward).join(' ')}</small></div>
    <div class="chg-bar"><i style="width:${Math.min(100, r.best/n.need*100).toFixed(1)}%"></i></div><em>あと ${chgNum(Math.max(0, n.need - r.best))}点</em>` : '<div><span>今週の目標はすべて達成</span></div>';
  $('chrFreeBtn').classList.toggle('hidden', !chgFreeReady());
  ov.classList.remove('hidden');
  stageLend($('chrStage'), info.element, null, good ? { act:'joy' } : { act:'roar', yaw:-0.3 });

  // 1行ずつ点が積み上がり、合計が追いかけて伸びる
  chgClearResult();
  const rows = [...ov.querySelectorAll('.chr-row')], scoreEl = $('chrScore');
  let shown = 0, sum = 0;
  const setScore = v=>{ shown = v; scoreEl.textContent = chgNum(Math.round(v)); };
  const rollTo = to=>{
    const from = shown, t0 = performance.now();
    const step = ()=>{ if(chgResultFinish !== finish || to !== sum) return;
      const p = Math.min(1, (performance.now() - t0)/CHG_COUNT_MS); setScore(from + (to - from)*(1 - Math.pow(1 - p, 3))); if(p < 1) requestAnimationFrame(step); };
    step();
  };
  const finish = ()=>{
    chgClearResult(); rows.forEach(x=> x.classList.add('is-in')); setScore(r.score); ov.classList.add('is-done');
    if(good) playSe('fanfare');
  };
  ov.classList.remove('is-done'); setScore(0); chgResultFinish = finish;
  rows.forEach((el, i)=> chgResultTimers.push(setTimeout(()=>{ el.classList.add('is-in'); sum += r.rows[i].pt; rollTo(sum); playSe('cardSwipe'); }, 500 + i*CHG_ROW_MS)));
  chgResultTimers.push(setTimeout(finish, 500 + rows.length*CHG_ROW_MS + 200));
}
function chgClearResult(){ chgResultTimers.forEach(clearTimeout); chgResultTimers = []; chgResultFinish = null; }
function closeChallengeResult(){
  chgClearResult();
  document.getElementById('challengeResult').classList.add('hidden');
  stageReturn(document.getElementById('chrStage'));
}
// ロビーへ。通常の「もう一度」と同じ後始末を通す
function challengeToLobby(){
  closeChallengeResult();
  document.getElementById('replayBtn').click();
  if(chgFromTitle){ chgFromTitle = false; titleLobbyPopups(); }
  updateChallengeEntry();
}

/* ===== シェア ===== */
function buildChallengeShare(r){
  const info = chgInfo(r.week), best = r.isBest, name = chgMonName(info.element);
  const spec = {
    accent:'#f4c430', accent2:'#1b2740', player:sharePlayerName(), score:chgNum(r.score), headline:`${chgNum(r.score)}点`,
    sub:'この点をこえられる？', bg:chgMapFile(info.mapKey), mon:{ element:info.element, skin:null },
    image:shareArtImage(info.element, null), imageLabel:`${name} ／ ${chgMapLabel(info.mapKey)}`,
    rows:r.rows.slice(0, 4).map(x=> ({ label:x.label, value:String(x.val || `+${chgNum(x.pt)}`) })),
    chips:['毎週の挑戦', ...(best ? ['🏆 自己最高'] : [])],
  };
  const text = buildShareText([`毎週の挑戦で ${chgNum(r.score)}点！`, `${name}で、この点をこえられる？`, 'リンクを開くと、すぐ同じ条件で挑戦できます'], null, challengeLink(info.week, r.score));
  return { spec, text };
}

/* ===== リンクから来た人の入口 =====
   タイトル画面で「TAP START」の代わりに出し、1回押すだけで試合が始まる */
function challengeTitleInvite(){
  const link = typeof challengeFromLink === 'function' ? challengeFromLink() : null, info = link && chgInfo(link.week);
  if(!info || !info.open) return false;
  const box = document.getElementById('titleChallenge');
  document.getElementById('tchTarget').innerHTML = link.target > 0 ? `${chgNum(link.target)}<em>点</em>` : '';
  document.getElementById('tchLead').textContent = link.target > 0 ? 'この点をこえられる？' : '今週の挑戦';
  document.getElementById('tchNote').textContent = `${chgMonName(info.element)}で10体と戦う・2〜3分`;
  document.getElementById('tchGoBtn').textContent = link.target > 0 ? 'この点に挑戦' : '挑戦する';
  document.getElementById('tchGoBtn').onclick = e=>{
    e.stopPropagation();
    if(chgFromTitle) return;
    chgFromTitle = true;
    audioInit(); playSe('titleStart');
    const scr = document.getElementById('titleScreen');
    scr.classList.add('fading'); setTimeout(()=> scr.classList.add('hidden'), 660);
    if(startChallenge(info.week)) startChallengeGuide();
  };
  box.classList.remove('hidden');
  document.getElementById('titleScreen').classList.add('has-challenge');
  return true;
}

/* ===== 初めて遊ぶ人の操作の案内 =====
   リンクから来た人はチュートリアルより先に試合をするので、練習試合と同じ帯で1つずつ出す。
   文と条件は data.js の TUTORIAL_STEPS が正。最初の「移動」だけここで足す */
const CHG_GUIDE_IDS = ['mLook', 'mAim', 'mKill', 'mTier', 'mZone'];
let chgGuideTimer = 0;
function startChallengeGuide(){
  clearInterval(chgGuideTimer);
  if(accountState.loggedIn || ['done', 'declined'].includes(loadTutorialProgress().state) || challengeMine().runs > 0) return;
  let from = null;
  const steps = [{ inMatch:true, limitSec:12, hint:'左下のスティックで移動しよう', enter:()=>{ from = { x:player.x, y:player.y }; }, done:()=> dist(player, from) > 120 },
    ...CHG_GUIDE_IDS.map(id=> TUTORIAL_STEPS.find(s=> s.id === id)).filter(Boolean)];
  game.tipTimer = 0;   // 全部入りの1行の説明とは重ねない
  let i = -1, at = 0;
  chgGuideTimer = setInterval(()=>{
    if(introState.active) return;
    if(!game.challenge || game.over || !player.alive){ clearInterval(chgGuideTimer); tutorialBandHide(); document.getElementById('tutorialLayer').classList.add('hidden'); return; }
    const st = steps[i];
    if(st && matchTime - at < Math.max(1.5, st.limitSec) && (matchTime - at < 1.5 || !st.done())) return;
    const next = steps[++i];
    if(!next){ clearInterval(chgGuideTimer); tutorialBandHide(); document.getElementById('tutorialLayer').classList.add('hidden'); return; }
    at = matchTime;
    if(next.enter) next.enter();
    tutorialBandShow(next, `${i + 1}/${steps.length}`);
  }, 200);
}

/* ===== おかえりの札 ===== */
let chgComebackShown = false;
function showComebackCard(){
  if(chgComebackShown || typeof comebackBonus !== 'function' || tutorialBlocksPopups()) return;
  const c = comebackBonus();
  if(!c) return;
  chgComebackShown = true;
  document.getElementById('comebackLead').textContent = `${c.days}日ぶりです。また来てくれてうれしいです`;
  document.getElementById('comebackReward').innerHTML = rewardParts(c.reward).map(x=> `<span>${x}</span>`).join('');
  lobbyOpenOverlay('comebackPopup');
  playSe('pickup');
}

{
  const on = (id, fn)=> document.getElementById(id).addEventListener('click', fn);
  on('openChallengeBtn', ()=> openChallengeScreen());
  on('closeChallengeBtn', closeChallengeScreen);
  on('chgGoBtn', ()=> goChallenge(chgWeek));
  on('chrAgainBtn', ()=>{ const w = challengeResult().week; closeChallengeResult(); startChallenge(w); });
  on('chrShareBtn', ()=>{ const s = buildChallengeShare(challengeResult()); openShareOverlay(s.spec, s.text); });
  on('chrLobbyBtn', challengeToLobby);
  on('chrFreeBtn', ()=>{ challengeToLobby(); openGachaScreen(); });
  on('gachaFreeBtn', playFreeGacha);
  on('comebackOkBtn', ()=>{ lobbyCloseOverlay('comebackPopup'); updateAccountBar(); });
  document.getElementById('challengeResult').addEventListener('pointerdown', ()=>{ if(chgResultFinish) chgResultFinish(); }, { passive:true });
  updateChallengeEntry();
}
