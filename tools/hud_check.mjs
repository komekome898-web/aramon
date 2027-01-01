#!/usr/bin/env node
/* 試合中の画面(#hud)の検査と撮影(開発用)。layout_test.mjs はメニューの画面だけを見るので、試合中はこちら。
     node tools/hud_check.mjs [--shot 出力先] [--only 個人|チーム|リアル]   # --only で分けて同時に回せる
   本物の試合を始めてループを止め、欄がいちばん混む状態(技3枠・状態変化4つ・撃破ログ3件・味方・ピン)を作って、
   ①欄どうしの重なり ②画面からのはみ出し ③押す物の小ささ を数字で出す。1つでもあれば終了コード1。 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SHOT = process.argv.includes('--shot') ? process.argv[process.argv.indexOf('--shot')+1] : null;
// 568x320(初代SE)は対象外: 回転ボタンとミニマップが以前から重なる。iOS15止まりの端末で、直すには並びごと変える必要がある
const SIZES = [[667,375],[736,414],[844,390],[932,430],[375,667],[390,844]];   // 最後の2つは縦持ち(強制横向き)
const MODES = [
  ['個人', `game.selectedElement='suezo';startGame()`],
  ['チーム', `game.selectedElement='suezo';startGame()`],
  ['リアル', `setRealMapMode(true);game.selectedElement='suezo';startGame()`],
];
const PARTS = ['hpPanel','squadPanel','statsPanel','counterPanel','minimapWrap','movePanel','joystickBase','fireBtn','dashBtn','pingBtn','turnLeftBtn','turnRightBtn','crosshair','killFeed','killBanner','dmgChain'];
// 重なってよい組(撃破ログは読むだけで、下の回転ボタンへタップを通す=発注者の指定)
const OK = new Set(['killFeed|turnLeftBtn','killFeed|turnRightBtn','turnLeftBtn|killFeed','turnRightBtn|killFeed']);
const TAP = { fireBtn:64, dashBtn:44, pingBtn:44, turnLeftBtn:44, turnRightBtn:44 };
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2', '.glb':'model/gltf-binary' };
const server = http.createServer((q, r)=>{
  const f = path.resolve(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if(f.endsWith('sw.js') || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
if(SHOT) fs.mkdirSync(SHOT, { recursive:true });
let bad = 0;
async function run([mode, js], [w, h]){
  const page = await browser.newPage({ viewport:{width:w,height:h}, screen:{width:w,height:h}, deviceScaleFactor:SHOT ? 2 : 1, isMobile:true, hasTouch:true });
  const tag = `${mode} ${w}x${h}`;
  page.on('pageerror', e => { bad++; console.log(`✗ ${tag} JSエラー ${String(e).slice(0,200)}`); });
  await page.addInitScript(()=>{
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => window.__hold ? 0 : raf(f);
    localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' }));
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil:'load' });
  await page.waitForFunction(()=>{ const t = document.getElementById('titleTapStart'); return t && !t.classList.contains('hidden'); }, null, { timeout:60000 });
  await page.evaluate(()=> document.getElementById('titleScreen').click());
  await page.waitForTimeout(600);
  await page.evaluate(js);
  await page.waitForFunction(()=> game.started && player, null, { timeout:60000 });
  await page.waitForTimeout(1500);
  const res = await page.evaluate(({ PARTS, TAP, team })=>{
    window.__hold = true;
    document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden),[id*=oginBonus]').forEach(o => o.classList.add('hidden'));
    introState.active = false;
    player.moveTierUnlocked = 3; player.moveTierSelected = 2; player.hp = Math.round(player.maxHp*0.62); player.guts = 40;
    player.burnUntil = player.slowUntil = player.poisonUntil = matchTime + 9;
    player.stateCooldownUntil = matchTime + 58;
    if(!team){ player.teamId = 1; let n = 0; for(const e of entities){ if(e !== player){ e.teamId = n++ < 2 ? 1 : 2; } } }
    else {   // チーム戦はマルチでしか始まらないので、組分けだけ手で作って味方の欄を出す
      game.teamSize = 3; teamMembersById.clear();
      entities.forEach((e, i)=>{ e.teamId = Math.floor(i/3); if(!teamMembersById.has(e.teamId)) teamMembersById.set(e.teamId, []); teamMembersById.get(e.teamId).push(e); });
      player.freezeUntil = matchTime + 9;
    }
    const near = entities.find(e => e !== player && e.teamId !== player.teamId);
    teamPings.set(player.id, { kind:'enemy', targetId:near.id, senderId:player.id, bornAt:matchTime, expireAt:matchTime+99 });
    document.getElementById('killFeed').innerHTML = '';
    const me = displayNameFor(player);
    ['ゴルゴンゾーラ三世 が ライガーキング を倒した', `${me} が ドラゴン を倒した`, `ライ II が ${me} を倒した`].forEach(pushKillFeed);
    if(typeof render==='function') render();
    updateHUD(); player.damageDealt += 48; updateHUD(); player.hp -= 12; updateHUD();
    { const v = entities.find(e => e !== player && e.alive); if(v){ v.name = 'ゴルゴンゾーラ三世'; killEntity(v, player); } }   // 本物の撃破の処理を通す
    const kb = [document.getElementById('killBannerTitle').textContent, document.getElementById('killBannerName').textContent].join(' ');
    // 続けて33回当てた・撃破の筆文字が出ている、いちばん混んだ状態
    if(typeof mfxState !== 'undefined' && MATCH_FX.on){ mfxState.hits = 33; mfxState.until = matchTime + 9; document.getElementById('dmgChain').textContent = '1284'; mfxChainLook(document.getElementById('dmgChain')); }
    // 味方の欄・ピンはモードの判定に関係なく出して、混んだ状態を作る
    document.getElementById('pingBtn').classList.remove('hidden');
    const root = document.getElementById('hud');
    const rect = el => { let x=0, y=0, e=el; while(e && e!==root){ x += e.offsetLeft; y += e.offsetTop; const t = new DOMMatrix(getComputedStyle(e).transform); x += t.e; y += t.f; e = e.offsetParent; } return [x, y, x+el.offsetWidth, y+el.offsetHeight]; };
    const out = [], rs = {};
    for(const id of PARTS){ const el = document.getElementById(id); if(el && el.offsetParent !== null && el.offsetWidth) rs[id] = rect(el).map(Math.round); }
    const W = root.offsetWidth, H = root.offsetHeight, ids = Object.keys(rs);
    for(const id of ids){
      const r = rs[id];
      if(r[0] < 0 || r[1] < 0 || r[2] > W || r[3] > H) out.push(['はみ出し', id, r]);
      if(TAP[id] && Math.min(r[2]-r[0], r[3]-r[1]) < TAP[id]) out.push(['小さい', id, r]);
      const el = document.getElementById(id);
      if(el.scrollWidth > el.clientWidth + 2) out.push(['中身が横にあふれている', id, [el.scrollWidth, el.clientWidth]]);
    }
    for(let i=0;i<ids.length;i++) for(let j=i+1;j<ids.length;j++){
      const a = rs[ids[i]], b = rs[ids[j]], ox = Math.min(a[2],b[2])-Math.max(a[0],b[0]), oy = Math.min(a[3],b[3])-Math.max(a[1],b[1]);
      if(ox > 1 && oy > 1) out.push(['重なり', ids[i]+'|'+ids[j], [ox, oy]]);
    }
    if(!kb.startsWith(team ? 'ダウン ' : '撃破 ')) out.push(['撃破の帯が出ない', 'killBanner', kb]);
    return { out, n: ids.length, rs };
  }, { PARTS, TAP, team: mode==='チーム' });
  const ng = res.out.filter(o => !OK.has(o[1]));
  bad += ng.length;
  console.log(`${ng.length ? '✗' : '✓'} ${tag} (${res.n}個)` + ng.map(o => `\n    ${o[0]} ${o[1]} ${JSON.stringify(o[2])}`).join(''));
  if(SHOT) await page.screenshot({ path: path.join(SHOT, `${{個人:'solo',チーム:'team',リアル:'real'}[mode]}_${w}x${h}.png`), timeout:120000 });
  await page.close();
}
const jobs = MODES.flatMap(m => SIZES.map(s => [m, s])).filter(([m, s]) => m[0]==='個人' || s[0]===844 || (m[0]==='チーム' && s[0]===667));
if(process.argv.includes('--only')){ const m = process.argv[process.argv.indexOf('--only')+1]; jobs.splice(0, jobs.length, ...jobs.filter(j => j[0][0] === m)); }
await Promise.all([0,1,2].map(async k => { for(let i=k;i<jobs.length;i+=3) await run(...jobs[i]); }));
await browser.close(); server.close();
console.log(bad ? `\n問題 ${bad}件` : '\n全チェックOK');
process.exit(bad ? 1 : 0);
