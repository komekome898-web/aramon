/* 実際に遊んで不具合を探す(開発用。ゲームには読み込まない)。
   本物のゲームループを**作り物の時計**で速回しし、プレイヤーの代わりに歩く・狙う・撃つ・拾うを行って、
   ロビーの「出撃」から結果の画面が出るまでを通す。

     node tools/playtest.mjs                          全部の遊び方を1回ずつ
     node tools/playtest.mjs --only br30,explore      名前の一部で絞る(並べて走らせて時間を縮める)
     node tools/playtest.mjs --out <dir>              30秒ごとと結果の画面を撮る
     node tools/playtest.mjs --date 2026-12-27        その日付で遊ぶ(催しの開幕前の確認)
     node tools/playtest.mjs --element dullahan --seed 5
     node tools/playtest.mjs --date 2026-12-27 --rp 3000   段位のRPを決めて遊ぶ(相手の鋭さの確認)
     node tools/playtest.mjs --only br30 --fresh --rp 0 --played 0   はじめて来た人の1試合目(はじめの5試合の手加減 ROOKIE_MATCHES)
     node tools/playtest.mjs --only explore --quest h1a,h4a --gear horn:3 --wall 200   探検の依頼(全部なら all、猛者は h4a!)。装備のセットと強化の段
     node tools/playtest.mjs --only raid --god --every 5 --out <dir>   倒れずに、5秒ごとに撮る(ボスの技を全部見る)

   見る物(1つでもあれば最後に「問題あり」と出して終了コード1):
     ・ページのエラー / ループの中で握りつぶされたエラー
     ・位置・体力が数でなくなった、世界の外へ出た
     ・画面に undefined・NaN・null が出た
     ・制限時間までに結果の画面へ着かなかった
   見る数字(面白さの手がかり。合否には使わない): 最初に攻撃が当たるまでの秒数、
     敵が近くにいなかった一番長い時間、つかえて動けなかった回数、順位・撃破・与ダメージ */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d)=>{ const i = argv.indexOf('--'+n); return i>=0 ? argv[i+1] : d; };
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = opt('out', null), ONLY = opt('only', null), ELEMENT = opt('element', 'fire');
const RANK_RP = opt('rp', null), PLAYED = +opt('played', 99);   // 段位のRP(相手の鋭さの確認用。--date と一緒に使う)
const DATE = opt('date', null), SEED = +opt('seed', 7), PORT = argv.includes('--port'), FRESH = argv.includes('--fresh'), GOD = argv.includes('--god'), EVERY = +opt('every', 30);
const QUEST = opt('quest', null), GEAR = opt('gear', null), LV = +opt('lv', 30), STAT = +opt('stat', 130), NEAR = argv.includes('--near'), DODGE = +opt('dodge', 0), CHAIN = +opt('chain', 0);   // --dodge 0.5: 大型の攻撃の半分を、逃げずに直前のDASHで避けようとする(見切り)
// 探検の依頼と装備、マスモンの育ち具合、大型の近くから始めるか
const WALL = +opt('wall', 55) * 1000;   // 1つの遊び方に使ってよい実時間

/* 遊び方の表。1行足せば1つ増える。map はロビーのマップ選択、limit はゲーム内の秒数の上限 */
const RUNS = [
  { name:'br30-wild',    mode:'single', sub:'br30', map:'wild' },
  { name:'br30-papas',   mode:'single', sub:'br30', map:'papas' },
  { name:'br30-toble',   mode:'single', sub:'br30', map:'toble' },
  { name:'br30-mandy',   mode:'single', sub:'br30', map:'mandy' },
  { name:'br30-kaurea',  mode:'single', sub:'br30', map:'kaurea' },
  { name:'br30-palepale',mode:'single', sub:'br30', map:'palepale' },
  { name:'team-br20',    mode:'team',   sub:'br20', map:'wild' },
  { name:'team-arena',   mode:'team',   sub:'arena', map:'wild' },
  { name:'raid',         mode:'raid',   demo:true },
  ...(QUEST === 'all' ? [...fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8').matchAll(/\{ id:'(\w+)', star:/g)].map(m => m[1]) : (QUEST || '').split(',')).map(q => ({ name:'explore' + (q ? '-' + q : ''), mode:'explore', quest:q || null })),
  { name:'challenge',    mode:'single', sub:'br30', challenge:true },   // 毎週の挑戦(2026-12-28 より前は --date が要る)
].filter(r => !r.challenge || (DATE || new Date(Date.now() + 9*36e5).toISOString().slice(0, 10)) >= '2026-12-28').filter(r => !ONLY || ONLY.split(',').some(k => r.name.includes(k)));

const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json',
  '.png':'image/png', '.jpg':'image/jpeg', '.mp3':'audio/mpeg', '.mp4':'video/mp4', '.woff2':'font/woff2' };
const server = http.createServer((req, res)=>{
  const f = path.resolve(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if(f.endsWith('sw.js') || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));

// 作り物の時計。__adv(ms) で進める。__live の間は実時間に合わせて進み続ける(読み込み・画面の切り替え用)
function installClock({ date, seed }){
  const RT = window.setTimeout.bind(window), RD = Date, base = date ? new RD(date + 'T20:00:00').getTime() : RD.now();
  let vt = 0, id = 1; const timers = new Map(); let raf = new Map();
  performance.now = ()=> vt;
  Date = class extends RD{ constructor(...a){ if(a.length) super(...a); else super(base + vt); } static now(){ return base + vt; } };
  window.setTimeout = (f, d=0, ...a)=>{ const i = id++; timers.set(i, { at:vt + Math.max(0, +d||0), f, a }); return i; };
  window.setInterval = (f, d=0, ...a)=>{ const every = Math.max(4, +d||4), i = id++; timers.set(i, { at:vt+every, every, f, a }); return i; };
  window.clearTimeout = window.clearInterval = i=>{ timers.delete(i); };
  window.requestAnimationFrame = f=>{ const i = id++; raf.set(i, f); return i; };
  window.cancelAnimationFrame = i=>{ raf.delete(i); };
  window.__errs = [];
  const note = e => { const s = String((e && e.stack) || e).slice(0, 400); if(__errs.length < 40 && !__errs.includes(s)) __errs.push(s); };
  window.addEventListener('error', e => note(e.error || e.message));
  window.addEventListener('unhandledrejection', e => note(e.reason));
  const ce = console.error.bind(console);
  console.error = (...a)=>{ const er = a.find(x => x instanceof Error); if(er && !/firebase|gstatic|Failed to fetch|NetworkError/i.test(a.map(String).join(' '))) note(er); ce(...a); };
  window.__adv = ms => {
    vt += ms;
    for(const [i, t] of [...timers].filter(([, t]) => t.at <= vt).sort((a, b) => a[1].at - b[1].at)){
      if(!timers.has(i)) continue;
      if(t.every) t.at = vt + t.every; else timers.delete(i);
      try{ typeof t.f === 'function' ? t.f(...t.a) : 0; }catch(e){ note(e); }
    }
    const q = raf; raf = new Map();
    for(const f of q.values()){ try{ f(vt); }catch(e){ note(e); } }
  };
  window.__live = true;
  (function pump(){ if(window.__live) window.__adv(33); RT(pump, window.__live ? 12 : 40); })();
  let s = seed; Math.random = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s/4294967296; };
  localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' }));
}

// プレイヤーの代わり。1コマごとに呼ばれ、ジョイスティック・視点・FIREの状態だけを書く(当たり判定には触らない)
function installPlayer(){
  const m = window.__play = { firstHit:null, quiet:0, quietMax:0, stuck:0, lastX:0, lastY:0, chk:0, dodge:0, picks:0, bad:[], texts:[], minAlive:null };
  const bad = s => { if(m.bad.length < 20 && !m.bad.includes(s)) m.bad.push(s); };
  window.__botStep = dt => {
    if(!game.started || game.over || !player || (typeof introState !== 'undefined' && introState.active)) return;
    for(const e of entities) if(!Number.isFinite(e.x) || !Number.isFinite(e.y) || !Number.isFinite(e.hp)) bad(`数でない値: ${e.isPlayer ? '自分' : e.element} x=${e.x} y=${e.y} hp=${e.hp}`);
    const W = typeof WORLD === 'number' ? WORLD : (WORLD.w || WORLD.size || 0);
    if(W && (player.x < -50 || player.y < -50 || player.x > W+50 || player.y > W+50)) bad(`世界の外: ${player.x|0},${player.y|0}`);
    if(player.damageDealt > 0 && m.firstHit === null) m.firstHit = Math.round(matchTime);
    joystick.active = false; joystick.nx = joystick.ny = 0; fireBtnHeld = false;
    if(!player.alive) return;
    let foe = null, fd = 1e9;
    for(const e of entities){
      if(e === player || !e.alive || (typeof sameTeam === 'function' && sameTeam(player, e)) || e.isVillager) continue;
      const d = Math.hypot(e.x-player.x, e.y-player.y); if(d < fd){ fd = d; foe = e; }
    }
    if(game.explore && typeof exploreState !== 'undefined' && exploreState.quest){   // 依頼: 相手の大型へまっすぐ向かい、予告の円から出る
      const bs = exploreState.bosses.filter(q => !q.defeated).map(q => getEntity(q.id)).filter(b => b && b.alive);
      const b = bs.sort((a, c) => Math.hypot(a.x-player.x, a.y-player.y) - Math.hypot(c.x-player.x, c.y-player.y))[0];
      if(b && window.__near && Math.hypot(b.x-player.x, b.y-player.y) > 1500){ const q = clearObstaclePoint(b.x + 1000, b.y, 60); player.x = q.x; player.y = q.y; }   // --near: 歩く時間を飛ばす
      if(b && !(foe && !foe.isExploreBoss && fd < 160)){ foe = b; fd = Math.max(1, Math.hypot(b.x-player.x, b.y-player.y) - b.radius); }
      const pend = b && b.exPending, inM = pend && pend.marks.find(k => !k.fired && Math.hypot(k.x-player.x, k.y-player.y) < k.r + 40);
      if(exploreState.quest && exploreState.quest.run && exploreState.quest.run.st === 'offer') exploreRunChoose(exploreState.quest.run.i < window.__chain ? 1 : 2);   // --chain N: N体まで続けて帰る
      if(window.__dodge){   // 逃げずに待ち、範囲の縁が届く0.1秒前にDASH
        if(pend && pend.__stay === undefined) pend.__stay = Math.random() < window.__dodge;
        for(const ae of areaEffects) if(ae.exploreBossAttack && !ae.__try && player.dashCooldown <= 0){
          const left = (Math.hypot(ae.x-player.x, ae.y-player.y) - player.radius)/ae.fillSpeed - (matchTime - ae.spawnAt);
          if(left < 0.1 && left > -0.02 && Math.hypot(ae.x-player.x, ae.y-player.y) < ae.range){ ae.__try = true; tryDash(player); }
        }
      }
      if(inM && !(window.__dodge && pend.__stay && player.dashCooldown <= 0.4) && matchTime - pend.startAt > 0.35){   // 0.35秒たってから気づく
        const a = Math.atan2(player.y-inM.y, player.x-inM.x) + (inM.angle != null ? (Math.sin(Math.atan2(player.y-inM.y, player.x-inM.x) - inM.angle) >= 0 ? 1.4 : -1.4) : 0);
        joystick.active = true; const rel = a - camState.yaw; joystick.nx = Math.sin(rel); joystick.ny = -Math.cos(rel); return;
      }
    }
    if(foe && fd < 900){ m.quietMax = Math.max(m.quietMax, m.quiet); m.quiet = 0; } else m.quiet += dt;
    if(player.moveTierUnlocked > (player.moveTierSelected||1) && player.guts > 55) player.moveTierSelected = player.moveTierUnlocked;
    else if(player.guts < 25) player.moveTierSelected = 1;
    const mv = activeMove(player), range = mv.range || 300;
    let tx = null, ty = null, strafe = 0;
    if(foe && fd < Math.max(700, range*1.2)){
      tx = foe.x; ty = foe.y;
      if(fd < range*0.92) fireBtnHeld = true;
      if(game.raid) strafe = Math.sin(matchTime*0.7) > 0 ? 1 : -1;   // ボスには近づきすぎず、横へ動いて避ける
      else if(fd < range*0.6) strafe = Math.sin(matchTime*0.9) > 0 ? 1 : -1;
    }else{
      const items = (typeof lootItems !== 'undefined' ? lootItems : []);
      let it = null, id = 700; for(const l of items){ const d = Math.hypot(l.x-player.x, l.y-player.y); if(d < id){ id = d; it = l; } }
      if(it){ tx = it.x; ty = it.y; }
      else if(foe){ tx = foe.x; ty = foe.y; }
    }
    if(typeof zone !== 'undefined' && zone && zone.r && !game.explore && Math.hypot(player.x-zone.x, player.y-zone.y) > zone.r*0.9){ tx = zone.x; ty = zone.y; strafe = 0; }
    if(tx !== null) camState.yaw = Math.atan2(ty-player.y, tx-player.x);
    joystick.active = true; joystick.ny = strafe ? (game.raid && fd > range*0.85 ? -1 : game.raid && fd < range*0.6 ? 1 : -0.2) : -1; joystick.nx = strafe;
    m.chk += dt;
    if(m.chk > 1){
      const moved = Math.hypot(player.x-m.lastX, player.y-m.lastY);
      if(moved < 12 && !strafe && !(player.freezeUntil > matchTime)){ m.stuck++; m.dodge = 1.2; }
      m.lastX = player.x; m.lastY = player.y; m.chk = 0;
    }
    if(m.dodge > 0){ m.dodge -= dt; joystick.nx = m.stuck % 2 ? 1 : -1; joystick.ny = 0.3; }
  };
  window.__scanText = ()=>{
    const w = document.createTreeWalker(document.getElementById('appRoot') || document.body, NodeFilter.SHOW_TEXT);
    while(w.nextNode()){
      const t = w.currentNode.nodeValue.trim();
      if(t && /undefined|NaN|\[object|\bnull\b/.test(t) && !/^(SCRIPT|STYLE)$/.test(w.currentNode.parentElement.tagName) && w.currentNode.parentElement.getClientRects().length) bad('画面の文字: ' + t.slice(0, 60));
    }
  };
}

async function play(run){
  const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
  const [w, h] = PORT ? [390, 844] : [844, 390];
  const page = await browser.newPage({ viewport:{ width:w, height:h }, screen:{ width:w, height:h }, isMobile:true, hasTouch:true });
  const res = { name:run.name, problems:[] };
  try{
    // 本番のデータベースへは一切つながない(記録・ランキング・ゴーストを汚さない)
    await page.route(/gstatic\.com\/firebasejs|firebasedatabase\.app|identitytoolkit/, r => r.abort());
    await page.addInitScript(installClock, { date:DATE, seed:SEED });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil:'load' });
    await page.waitForFunction(()=>{ const t = document.getElementById('titleTapStart'); return t && !t.classList.contains('hidden'); }, null, { timeout:40000, polling:100 });
    await page.evaluate(()=> document.getElementById('titleScreen').click());
    await page.waitForTimeout(500);
    await page.evaluate(installPlayer);
    await page.evaluate(({ run, ELEMENT, FRESH, RANK_RP, GEAR, LV, STAT, NEAR, PLAYED, DODGE, CHAIN })=>{
      const S = defaultLocalStats(); S.solo.totalMatches = PLAYED; saveLocalStats(S);
      if(RANK_RP != null) saveRank(Object.assign(loadRank(), { rp:+RANK_RP }));
      document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden)').forEach(o => o.classList.add('hidden'));
      window.__aramonLogMatch = async ()=> true;   // 本番の記録を汚さない
      window.__aramonSubmitChallenge = async ()=> true; window.__aramonFetchChallenge = async ()=> [];
      game.selectedElement = ELEMENT;
      // 育成ずみの1体で遊ぶ(--fresh なら育てていない姿)
      if(!FRESH) saveMastermons({ [ELEMENT]:{ element:ELEMENT, name:'テスト', level:LV, exp:0, tickets:3, stats:{ life:STAT, power:STAT, wisdom:STAT, accuracy:STAT, evasion:STAT, vitality:STAT } } });
      game.selectedMastermonKey = FRESH ? null : ELEMENT;
      if(run.map) game.selectedMap = run.map;
      setLobbyMode(run.mode); if(run.sub) setLobbySubMode(run.sub);
      // 描くのは60コマに1回だけ(絵は要らないが、描画の中のエラーは拾う)
      const real = window.render; let n = 0; window.render = (...a)=>{ if(window.__draw || n++ % 60 === 0) real(...a); };
      window.__live = false;
      if(run.challenge){ if(!startChallenge()) throw new Error('挑戦が始まらない'); }
      else if(run.demo) raidStart(false, true); else if(run.mode === 'team'){ netState.mode = 'solo'; startGame(); } else { updatePlayButtonsEnabled(); document.getElementById('joinBtn').click(); }
      window.__near = NEAR; window.__dodge = DODGE; window.__chain = CHAIN;
      if(run.mode === 'explore'){   // 出発は狩りの受付から
        if(GEAR){ const [set, lv] = GEAR.split(':'), ks = Object.keys(EXPLORE_GEAR).filter(k => EXPLORE_GEAR[k].set === set && !EXPLORE_GEAR[k].root), equip = {}, l = {}; for(const k of ks){ equip[EXPLORE_GEAR[k].slot] = k; l[k] = +lv || 1; } saveExploreGear({ owned:ks, equip, lv:l }); }
        if(run.quest) saveExploreHunt({ pts:1e6, tokens:0, clr:{ up1:1, up2:1, [run.quest.replace('!', '')]:1 }, book:{} });
        if(/^(wk|sv)/.test(run.quest)){ const H = loadExploreHunt(); if(run.quest !== 'wk') H.sv = [{ i:1, b:run.quest.slice(2) || 'uneb', s:6, v:1, l:10, f:3, r:2, u:3 }]; saveExploreHunt(H); exploreHuntPick = run.quest === 'wk' ? 'wk' : 'sv1'; exploreStart(); } else { exploreHuntView.sel = run.quest; openExploreHunt('quest'); document.getElementById('exploreHuntGoBtn').click(); }
      }
    }, { run, ELEMENT, FRESH, RANK_RP, GEAR, LV, STAT, NEAR, PLAYED, DODGE, CHAIN });
    const t0 = Date.now(); let lastShot = -99, st = null;
    while(Date.now()-t0 < WALL){
      st = await page.evaluate(GOD=>{
        const RD = Object.getPrototypeOf(Date), t = RD.now();
        // 始まるまでは素材の読み込み(実時間)を待つので、時計だけを何日も進めてしまわないよう小刻みにする
        for(let n = 0; RD.now()-t < 700 && (game.started || n < 10) && !game.over; n++){ if(GOD && player) player.hp = player.maxHp; __botStep(0.05); __adv(50); }
        if(game.over) for(let n = 0; n < 30; n++) __adv(33);
        __scanText();
        const vis = id => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
        const p = player || {};
        const QS = game.explore && exploreState.quest ? ` [体力${p.maxHp|0} 被ダメ×${(p.trainDmgTakenMult||1).toFixed(2)} 力尽き${exploreState.faints} 回避${exploreState.dodges||0}/見切り${exploreState.justs||0} 相手${exploreState.bosses.map(r => { const b = getEntity(r.id); return b && b.alive ? Math.round(b.hp/b.maxHp*100) + '%' : '0%'; }).join('/')}]` : '';
        return { QS, t:matchTime, started:game.started, over:game.over, q: game.explore && exploreState.finished ? (F => `${F.reason} 力尽き${F.faints} ${F.items.map(i => i.key + i.kept).join(' ')} AR+${F.hunt.pts} 狩り${exploreState.bosses.map(b => Math.round(b.killSec || 0)).join('/')}秒`)(exploreState.finished) : null, result:vis('resultScreen') || vis('exploreResultOverlay'), alive:p.alive, hp:p.hp,
          kills:p.kills, dmg:Math.round(p.damageDealt||0), left:entities.filter(e => e.alive && !e.isRaidBoss).length, place:p.placement || null };
      }, GOD);
      if(OUT && st.t - lastShot >= EVERY){ lastShot = st.t; await shot(page, run.name + '_' + String(Math.round(st.t)).padStart(3, '0')); }
      if(st.result) break;
      if(!st.started) await page.waitForTimeout(60);
    }
    Object.assign(res, st);
    if(st.result){ await page.evaluate(()=>{ for(let i=0;i<150;i++) __adv(33); __scanText(); }); if(OUT) await shot(page, run.name + '_result'); }
    else res.problems.push(`${Math.round(st.t)}秒まで進めたが結果の画面に着かなかった(残り${st.left}体)`);
    if(run.challenge) res.challenge = await page.evaluate(()=>{ const c = challengeResult(); return c && `${c.score}点 ` + c.rows.map(r => r.label + r.pt).join(' '); });
    const m = await page.evaluate(()=> ({ ...__play, errs:__errs }));
    Object.assign(res, { firstHit:m.firstHit, quietMax:Math.round(Math.max(m.quietMax, m.quiet)), stuck:m.stuck });
    res.problems.push(...m.bad, ...m.errs);
  }catch(e){ res.problems.push('検査が止まった: ' + String(e).slice(0, 300)); }
  await browser.close();
  return res;
}
async function shot(page, name){
  fs.mkdirSync(OUT, { recursive:true });
  await page.evaluate(()=>{ window.__draw = true; __adv(33); window.__draw = false; });
  await page.screenshot({ path:path.join(OUT, name + '.png'), timeout:60000 }).catch(()=>{});
}

let ng = 0;
for(const run of RUNS){
  const r = await play(run);
  if(r.q) console.log('    ' + r.q);
  console.log(`${r.problems.length ? '✗' : '✓'} ${r.name}: ${Math.round(r.t||0)}秒${r.QS || ''} / 撃破${r.kills} 与ダメ${r.dmg} 順位${r.place} / 最初の命中${r.firstHit}秒 敵なし最長${r.quietMax}秒 つかえ${r.stuck}回${r.challenge ? ' / ' + r.challenge : ''}`);
  for(const p of r.problems){ ng++; console.log('    ' + p.replace(/\n\s*/g, ' ← ').slice(0, 400)); }
}
server.close();
console.log(ng ? `問題あり ${ng}件` : '問題なし');
process.exit(ng ? 1 : 0);
