/* =====================================================================
   毎週の挑戦

   毎週月曜0時(日本時間)に中身が替わる。全員が同じモンスター(素の姿・同じ強さ)・同じ地形・
   同じ相手・同じ落とし物で戦い、点数を競う。何度でも挑めて、一番良い点だけが残る。

   ・何を遊ぶかは予定表(data.js の SCHEDULE.challenge)だけ。**表に無い週は自動で決まる**(用意を忘れても止まらない)。
   ・試合は startGame({challenge:週}) が組み立てる。違いの入口は game.challenge(週の文字列 / null)1つ。
   ・記録は raids/ch_<週>/players(レイドと同じ場所の別の名前。データベースのルールを変えずに済む)。
   ・画面は challenge_ui.js。ここは決まりと記録と報酬だけを持つ。
===================================================================== */
const CHALLENGE_START = '2026-12-28';   // 最初の週(月曜)。これより前は入口を出さない
const CHALLENGE_RULE = {
  bots: 10, mapScale: 0.5, zoneTimeMult: 0.5,   // 広さと安全圏の速さは練習試合と同じ(2〜3分で決着)
  level: 60,            // 自分と相手の育ち具合。全員同じ
  botPowerMult: 0.7,    // 相手の力の合計(自分に対する割合)
  toughHp: 400,         // 自分は、どのモンスターでも体力この値ぶん耐える(受けるダメージを減らす)。
                        // 通常の試合の撃ち合いは2〜3秒で決まり、初めての人が何もできずに終わるため
  spawnClear: 1000,     // 開始時に敵がいない半径
  loot: 260,            // 落とし物の数
  calmSec: 12,          // 始まってからこの秒数は、自分から当てるまで狙われない(リンクで初めて来た人が操作を確かめる間)
};
// 点の決まり。速さは勝ったときだけ付く
const CHALLENGE_POINT = { kill:300, dmg:1, win:1000, hp:500, fastSec:240, fastPt:5 };
const CHALLENGE_SCORE_MAX = 20000;   // これを超える記録は並べない(ありえない点)
// 週の目標。届いた時に自動で渡す(1週につき1回ずつ)
const CHALLENGE_GOALS = [
  { need:1,    label:'1回挑む',      reward:{ gold:200, item:'moveTicket', n:1 } },
  { need:2000, label:'2,000点',      reward:{ gold:400 } },
  { need:4000, label:'4,000点',      reward:{ dia:15 } },
  { need:6000, label:'6,000点',      reward:{ dia:25 } },
];
// 週が終わったときの順位の報酬。人数が少ない週は称号を出さない
const CHALLENGE_MIN_PLAYERS = 3;
const CHALLENGE_PLACE = [
  { upTo:1, title:'week_champ',  reward:{ dia:50 } },
  { upTo:3, title:'week_strong', reward:{ dia:25 } },
];
const COMEBACK_DAYS = 14, COMEBACK_REWARD = { dia:250, item:'moveTicket', n:3 };
const CHALLENGE_KEY = 'aramon_challenge_v1';
const CHALLENGE_URL = 'https://komekome898-web.github.io/aramon/c.html';

/* ===== 週の決まり(日本時間の月曜0時で替わる。端末の時差に左右されない) ===== */
const CH_DAY = 864e5, CH_JST = 9 * 36e5;
function challengeWeekNow(){
  const d = new Date(Date.now() + CH_JST), back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * CH_DAY).toISOString().slice(0, 10);
}
function challengeWeekStart(week){ return Date.parse(week + 'T00:00:00Z') - CH_JST; }
// 遊べる週か(月曜の日付で、最初の週から今週まで)
function challengeWeekOk(week){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(week || '')) return false;
  const t = Date.parse(week + 'T00:00:00Z');
  return !isNaN(t) && new Date(t).getUTCDay() === 1 && week >= CHALLENGE_START && week <= challengeWeekNow();
}
function challengeOpen(){ return challengeWeekNow() >= CHALLENGE_START; }

/* ===== 種の決まった乱数。試合を組み立てる間だけ Math.random と入れ替える ===== */
function challengeRng(text){
  let h = 2166136261;
  for(const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ()=>{
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function challengePick(list, week, salt){ return list[Math.floor(challengeRng(week + salt)() * list.length)]; }

function challengeInfo(week){
  week = week || (challengeOpen() ? challengeWeekNow() : CHALLENGE_START);
  const maps = Object.keys(MAPS).filter(k=> isSelectableMap(k) && !MAPS[k].real3d);
  const row = SCHEDULE.challenge[week] || {};
  const element = ELEMENTS[row.element] ? row.element : challengePick(Object.keys(CHALLENGE_POOL()), week, 'e');
  const mapKey = maps.includes(row.mapKey) ? row.mapKey : challengePick(maps, week, 'm');
  // 相手は自分と違うモンスターだけ。自分に有利な属性は外す(最初に会うと何もできずに負ける)
  const rnd = challengeRng(week + 'foes'), aura = k=> getMonsterAura({ element:k });
  const pool = Object.keys(CHALLENGE_POOL()).filter(k=> k !== element && auraAdvantage(aura(k), aura(element)) !== 'adv');
  const foes = [];
  while(foes.length < CHALLENGE_RULE.bots && pool.length) foes.push({ element: pool.splice(Math.floor(rnd() * pool.length), 1)[0] });
  return { week, element, mapKey, foes, title: row.title || `${ELEMENTS[element].label}の${MAPS[mapKey].label}`,
           endsAt: challengeWeekStart(week) + 7 * CH_DAY, isCurrent: week === challengeWeekNow(), open: challengeOpen() };
}
/* 自動で決めるときの候補。**あとから足したモンスターは入れない**
   (足した日を境に、同じ週の中身が人によって変わってしまうため)。 */
function CHALLENGE_POOL(){
  const out = {};
  for(const k of ['mocchi','suezo','phoenix','fire','aqua','leaf','spark','rock','ark','warm','illumine','fox','god','zan','pixie','dullahan','hum','ogre','centaur','narga','joker'])
    if(ELEMENTS[k]) out[k] = 1;
  return out;
}

/* ===== 手元の記録 ===== */
function loadChallenge(){
  let s = null;
  try{ s = JSON.parse(localStorage.getItem(CHALLENGE_KEY)); }catch(err){}
  s = s && typeof s === 'object' ? s : {};
  return { id: s.id || '', weeks: s.weeks || {}, titles: s.titles || {}, free: s.free || '', back: s.back || 0 };
}
function saveChallenge(s){
  if(!s.id) s.id = Math.random().toString(36).slice(2, 8);   // 同じ名前の人と記録が混ざらないための印
  try{ localStorage.setItem(CHALLENGE_KEY, JSON.stringify(s)); }catch(err){}
  if(typeof accountMarkDirty === 'function') accountMarkDirty();
}
function challengeWeekRec(s, week){ return s.weeks[week] || (s.weeks[week] = { best:0, runs:0, goals:0 }); }
function challengeMine(week){
  const r = loadChallenge().weeks[week || challengeWeekNow()] || {};
  return { best: r.best || 0, runs: r.runs || 0 };
}
function challengeGoals(week){
  const m = challengeMine(week);
  return CHALLENGE_GOALS.map(g=> ({ label:g.label, need:g.need, reward:g.reward, done: g.need <= 1 ? m.runs > 0 : m.best >= g.need }));
}

/* ===== 始める。どの画面からでも呼べる ===== */
let challengeVia = null;      // リンクから来た週と点(challengeFromLink が控える)
let _challengeResult = null;
/* 自己ベストとの点差(試合中)。いちばん良かった回の点を CH_PACE_SEC 秒ごとに控えておき、同じ経過時間どうしで比べる。
   勝利の点(勝ち・残り体力・速さ)は終わってから付くので、比べるのは撃破と与ダメージの点だけ */
const CH_PACE_SEC = 5, CH_PACE_MAX = 72;   // 6分ぶん
let chPace = null;            // { tl:今回の点の並び, best:いちばん良かった回の並び or null }
function challengeLiveScore(){ return player.kills * CHALLENGE_POINT.kill + Math.round(player.damageDealt * CHALLENGE_POINT.dmg); }
function challengePaceTick(){   // 点差(比べる記録が無ければ null)。updateHUD から毎コマ呼ばれる
  if(!game.challenge || !chPace || !player) return null;
  const x = matchTime / CH_PACE_SEC, i = Math.floor(x), now = challengeLiveScore(), b = chPace.best;
  if(!game.over && player.alive) for(let k = chPace.tl.length; k <= i && k < CH_PACE_MAX; k++) chPace.tl.push(now);
  if(!b) return null;
  const at = (k)=> b[Math.min(k, b.length - 1)];
  return now - Math.round(at(i) + (at(i + 1) - at(i)) * (x - i));
}
function startChallenge(week){
  week = week || challengeWeekNow();
  if(!challengeWeekOk(week)){ pushToast('この挑戦はまだ始まっていません'); return false; }
  if(game.started && !game.over) return false;
  const info = challengeInfo(week);
  const keep = { el:game.selectedElement, mm:game.selectedMastermonKey };
  _challengeResult = null;
  const past = loadChallenge().weeks[week];
  chPace = { tl:[0], best: past && Array.isArray(past.tl) && past.tl.length > 1 ? past.tl : null };
  game.selectedElement = info.element; game.selectedMastermonKey = null;   // 素の姿で戦う
  const real = Math.random;
  Math.random = challengeRng(week + 'field');
  try{ startGame({ challenge: week }); }
  finally{
    Math.random = real;
    // ロビーの選択は元のまま(試合中に読むのは player のほう)
    game.selectedElement = keep.el; game.selectedMastermonKey = keep.mm;
  }
  return true;
}
/* 素材の読み込み具合や端末の設定で乱数の減り方が変わっても、区切りごとに同じ所から始める。
   startGame の「地形」「配置」「落とし物」の前で呼ぶ。挑戦でなければ何もしない。 */
function challengeReseed(part){ if(game.challenge) Math.random = challengeRng(game.challenge + part); }
function challengeMastermon(element){ return syntheticMastermonForLevel(element, CHALLENGE_RULE.level, 0); }
function challengeBotMastermon(element){
  const lim = battleStatLimitOf(challengeMastermon(game.selectedElement), game.selectedElement);
  lim.total = Math.round(lim.total * CHALLENGE_RULE.botPowerMult);
  return capMastermonToLimit(challengeMastermon(element), lim);
}

function challengeCalm(target){ return target === player && matchTime < CHALLENGE_RULE.calmSec && !(player.damageDealt > 0); }

// 自分が受けるダメージの倍率。開始時の体力から決めるので、試合中に体力が伸びたぶんはそのまま得になる
function challengeHurtMult(){
  if(!player.challengeHp0) player.challengeHp0 = player.maxHp;
  return Math.min(1, player.challengeHp0 / CHALLENGE_RULE.toughHp);
}

/* ===== 点数 ===== */
function challengeScore(o){
  const P = CHALLENGE_POINT, rows = [];
  rows.push({ label:'撃破', val:`×${o.kills}`, pt:o.kills * P.kill });
  rows.push({ label:'与えたダメージ', val:o.damage.toLocaleString(), pt:Math.round(o.damage * P.dmg) });
  if(o.isWin){
    rows.push({ label:'勝利', val:'', pt:P.win });
    rows.push({ label:'残り体力', val:`${Math.round(o.hp * 100)}%`, pt:Math.round(o.hp * P.hp) });
    rows.push({ label:'速さ', val:fmtTime(o.sec), pt:Math.max(0, Math.round((P.fastSec - o.sec) * P.fastPt)) });
  }
  return { score: rows.reduce((a, r)=> a + r.pt, 0), rows };
}
// showResultNow から1試合1回だけ呼ばれる
function challengeOnMatchEnd(isWin){
  const week = game.challenge;
  const { score, rows } = challengeScore({ isWin, kills:player.kills, damage:Math.round(player.damageDealt),
    hp: player.maxHp > 0 ? clamp(player.hp / player.maxHp, 0, 1) : 0, sec: player.deathAt || matchTime });
  const s = loadChallenge(), r = challengeWeekRec(s, week), isBest = score > r.best;
  r.runs++; if(isBest){ r.best = score; if(chPace) r.tl = chPace.tl.concat(challengeLiveScore()).slice(0, CH_PACE_MAX); }
  // 届いた目標。過ぎた週をリンクから遊んだときは、点だけ残して報酬は無し
  const gained = [];
  if(week === challengeWeekNow()){
    for(; r.goals < CHALLENGE_GOALS.length; r.goals++){
      const g = CHALLENGE_GOALS[r.goals];
      if(g.need > 1 && r.best < g.need) break;
      gained.push({ label:g.label, reward:g.reward });
    }
  }
  saveChallenge(s);
  for(const g of gained) grantReward(g.reward);
  const next = CHALLENGE_GOALS[r.goals], target = challengeVia && challengeVia.week === week ? challengeVia.target : 0;
  _challengeResult = { week, score, rows, isWin:!!isWin, best:r.best, isBest, runs:r.runs, gained,
    nextGoal: next && week === challengeWeekNow() ? { label:next.label, need:next.need, left:Math.max(0, next.need - r.best), reward:next.reward } : null,
    target, beat: target > 0 && score > target };
  challengeSend(week);
  return _challengeResult;
}
function challengeResult(){ return _challengeResult; }

/* ===== 記録の送信と順位 ===== */
function challengePlayerKey(s){ return getDisplayNameFromInput().replace(/[.#$/\[\]]/g, '_') + '_' + s.id; }
/* 自分の最高を送る。送れなかったら次に順位を見たときに送り直す(届いているかは向こうの点で分かる) */
function challengeSend(week){
  const s = loadChallenge(), r = s.weeks[week];
  if(!r || !r.runs || week !== challengeWeekNow() || !window.__aramonSubmitChallenge) return Promise.resolve(false);
  // 名前を変えても1人1件にする。最初に送った時の置き場所を使い続ける
  if(!r.key){ r.key = challengePlayerKey(s); saveChallenge(s); }
  return window.__aramonSubmitChallenge(week, r.key, { name:getDisplayNameFromInput(), score:r.best, element:challengeInfo(week).element, runs:r.runs });
}
async function challengeRanking(week){
  week = week || challengeWeekNow();
  if(!window.__aramonFetchChallenge) return [];
  const mine = loadChallenge().weeks[week] || {};
  let rows = await window.__aramonFetchChallenge(week);
  const me = rows.find(x=> x.key === mine.key);
  if(mine.runs && (!me || me.score < mine.best) && await challengeSend(week)) rows = await window.__aramonFetchChallenge(week);
  const key = (loadChallenge().weeks[week] || {}).key;
  return rows.filter(x=> x.score > 0 && x.score <= CHALLENGE_SCORE_MAX).sort((a, b)=> b.score - a.score || a.at - b.at)
    .map(x=> ({ name:x.name, score:x.score, element:x.element, me: !!key && x.key === key }));
}
/* 終わった週の順位の報酬と称号。起動して少しあとに1回だけ見る */
async function challengeSettle(){
  const now = challengeWeekNow();
  for(const [week, r] of Object.entries(loadChallenge().weeks)){
    if(week >= now || r.settled || !r.runs) continue;
    let rows; try{ rows = await challengeRanking(week); }catch(err){ return; }
    if(!rows.length) return;   // 読めなかったかもしれないので次の起動でもう一度
    const place = rows.findIndex(x=> x.me) + 1;
    const hit = place > 0 && rows.length >= CHALLENGE_MIN_PLAYERS ? CHALLENGE_PLACE.find(p=> place <= p.upTo) : null;
    const s = loadChallenge();
    if(s.weeks[week].settled) continue;
    s.weeks[week].settled = place || -1;
    if(hit) s.titles[hit.title] = week;
    saveChallenge(s);
    if(!hit) continue;
    grantReward(hit.reward);
    checkTitleUnlocks();
    pushToast(`先週の挑戦は${place}位！ ${rewardText(hit.reward)} と称号を受け取りました`);
  }
}

/* ===== リンク ===== */
function challengeLink(week, score){
  return `${CHALLENGE_URL}?ch=${week || challengeWeekNow()}` + (score > 0 ? `&p=${Math.round(score)}` : '');
}
// リンクから来た人の週と点。終わった週や先の週なら今週へ読み替える(点の勝負は同じ週だけ)
function challengeFromLink(){
  if(challengeVia) return challengeVia;
  if(!challengeOpen()) return null;
  let q; try{ q = new URLSearchParams(location.search); }catch(err){ return null; }
  if(!q.has('ch')) return null;
  const week = q.get('ch'), ok = challengeWeekOk(week), p = Math.floor(+q.get('p')) || 0;
  challengeVia = { week: ok ? week : challengeWeekNow(), target: ok && p > 0 && p <= CHALLENGE_SCORE_MAX ? p : 0 };
  return challengeVia;
}

/* ===== 1日1回の無料ガチャ と おかえりボーナス ===== */
function freeGachaReady(){ return challengeOpen() && loadChallenge().free !== dailyTodayStr(); }
function drawFreeGacha(){   // 今日の分を使った印だけ付ける。抽選と演出は doGacha
  if(!freeGachaReady()) return false;
  const s = loadChallenge(); s.free = dailyTodayStr(); saveChallenge(s);
  return true;
}
// 何日ぶりかは dailyCheckLogin が控える(daily.away)。渡すのは1人1回
function comebackBonus(){
  const days = loadDaily().away || 0, s = loadChallenge();
  if(!challengeOpen() || s.back || days < COMEBACK_DAYS) return null;
  s.back = Date.now(); saveChallenge(s);
  grantReward(COMEBACK_REWARD);
  return { days, reward: COMEBACK_REWARD };
}

challengeFromLink();
setTimeout(()=>{ if(challengeOpen()) challengeSettle().catch(()=>{}); }, 8000);
