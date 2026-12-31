/* 探検モードの協力(最大3人)を手元で確かめる(開発用。ゲームには読み込まない)。
   tools/net_probe.html?scene=explore が同じページの中に人数ぶんのゲームを立ち上げ、遅れ・ゆらぎ・欠けの
   ある通信でつなぐ。ここから各画面を操作して、全員の画面が同じになっているかを確かめる。

   使い方:
     node tools/explore_coop_test.mjs                    … 帰還まで(3人・片道75ms)
     node tools/explore_coop_test.mjs --end faint        … 力尽き3回で終わる
     node tools/explore_coop_test.mjs --end hostleft     … ホストが途中でやめる
     node tools/explore_coop_test.mjs --end quest        … 依頼(★4)を達成して全員が報酬を受け取る(--quest 'h4a!' で猛者 / --chain で連戦も)
     node tools/explore_coop_test.mjs --end silence      … ホストの通信が止まる
     node tools/explore_coop_test.mjs --players 2 --oneway 150 --loss 0.05 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium = null;
try { ({ chromium } = await import('playwright')); }
catch { ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const args = process.argv.slice(2);
const opt = (n, d)=>{ const i = args.indexOf('--' + n); return i >= 0 && args[i+1] ? args[i+1] : d; };
const SHOT = opt('shot', '');   // --shot 名前: 描画ありで撮る(検査の代わりに絵を残す)
const PLAYERS = Number(opt('players', 3)), END = opt('end', 'return'), QUEST = opt('quest', 'h4a');   // --quest 'h4a!' で猛者
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg' };
const server = http.createServer((q, r)=>{
  const f = path.resolve(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, ''));
  if(!f.startsWith(ROOT) || f.endsWith('sw.js') || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise(r=> server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport:{ width:1300, height:800 } });
await page.addInitScript(()=> localStorage.setItem('aramon_tutorial_v1', '{"state":"done"}'));
let bad = 0;
const check = (name, ok, info)=>{ if(!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${name}${info !== undefined ? '  ' + (typeof info === 'string' ? info : JSON.stringify(info)) : ''}`); };
const roles = ['host', 'guest', 'guest2'].slice(0, PLAYERS), gs = roles.slice(1);
const on = (role, src)=> page.evaluate(([role, src])=> document.getElementById(role + 'Frame').contentWindow.eval(`(()=>{${src}})()`), [role, src]);
const all = (src)=> Promise.all(roles.map(r=> on(r, src)));
const until = async (role, src, ms = 8000)=>{ const t = Date.now(); while(Date.now() - t < ms){ if(await on(role, `return !!(${src})`)) return true; await page.waitForTimeout(60); } return false; };
const same = (a)=> a.every(x=> JSON.stringify(x) === JSON.stringify(a[0]));

/* 依頼: 相手だけが出る・★の体力・装備の段がホストに届く・達成して全員が達成の精算を受ける */
async function chainRun(){
  for(const r of roles) check(`${r}: 連戦を選ぶ札が出る`, await until(r, `exploreState.quest.run&&exploreState.quest.run.st==='offer'`));
  await on('host', 'exploreRunChoose(1)'); await page.waitForTimeout(700);
  check('全員がそろうまで始まらない', await on('host', `return exploreState.quest.run.st==='offer'`), await on('guest', 'return [exploreState.quest.run.yes,exploreState.quest.run.all]'));
  for(const r of gs) await on(r, 'exploreRunChoose(1)');
  check('全員が選ぶと決まる', await until('host', `exploreState.quest.run.st==='rest'`));
  await on('host', 'exploreHunters().forEach(h=>{ h.hp = h.maxHp*0.3; }); exploreState.quest.run.until = matchTime + 0.5');
  for(const r of roles) check(`${r}: 次の大型が出る`, await until(r, `exploreState.quest.run.st==='fight'&&getEntity(exploreState.quest.run.id)`));
  await page.waitForTimeout(600);
  const b = await all('const r=exploreState.quest.run,b=getEntity(r.id); return [r.id,b.exBossId,b.maxHp,Math.round(b.exNestX),exploreState.bosses.length,exploreMaxFaints()]');
  check('次の大型が全員で同じ・力尽きは1回まで', same(b), b[0]);
  check('体力が半分戻る', await on('host', 'return exploreHunters().every(h=> h.hp >= h.maxHp*0.7)'));
  await on('host', `const b=getEntity(exploreState.quest.run.id); applyDamage(b, b.maxHp*3, entities.find(e=>e.netPlayerId==='p_guest'), {})`);
  for(const r of roles) check(`${r}: 勝つともう一度選べる`, await until(r, `exploreState.quest.run.st==='offer'&&exploreState.quest.run.i===1&&!exploreState.quest.run.choice`));
  await on(gs[0], 'exploreRunChoose(2)');
  check('1人が帰ると連戦は終わり', await until('host', `exploreState.quest.run.st==='end'`));
}
async function questRun(){
  const q = await all('const Q=exploreState.quest; return [Q&&Q.q.id+(Q.q.tough?"!":""), Q&&Q.star, exploreState.bosses.map(r=>r.bossId), getEntity(exploreState.bosses[0].id).maxHp, Math.round(exploreState.endsAt/60)]');
  check('同じ依頼・同じ相手', same(q) && q[0][0] === QUEST && q[0][2].length === 1, q[0]);
  const gear = await until('host', `exploreHunters().every(h=>h.exploreGear && h.exploreGear.lv.horn_body===7)`, 8000);
  check('仲間の装備の段がホストへ届く', gear, await on('host', 'return exploreHunters().map(h=>[h.netPlayerId,h.maxHp,h.exploreGear&&h.exploreGear.lv,h.exploreGear&&h.exploreGear.skills])'));
  for(const r of gs) check(`${r}: 体力がホストと同じ`, await on('host', `return exploreHunters().find(h=>h.netPlayerId==='p_${r}').maxHp`) === await on(r, 'return player.maxHp'));
  await on('host', `const b=getEntity(exploreState.bosses[0].id); exploreHunters().forEach((h,i)=>{ h.maxHp=h.hp=1e6; const p=clearObstaclePoint(b.x+500,b.y+i*80,30); h.x=p.x; h.y=p.y; });`);
  check('相手が戦い始める', await until('guest', `['roar','fight'].includes(getEntity(exploreState.bosses[0].id).exState)`, 10000));
  await on('host', `const b=getEntity(exploreState.bosses[0].id); applyDamage(b, b.maxHp*3, entities.find(e=>e.netPlayerId==='p_guest'), {});`);
  for(const r of roles) check(`${r}: 達成になる`, await until(r, 'exploreState.quest.done', 8000));
  if(args.includes('--chain')) await chainRun();   // 連戦: 全員が選ぶと次が出る。1人が帰ると終わる
  await page.waitForTimeout(2500);
  await on('host', 'exploreState.quest.run.until = matchTime + 5');   // 拾う時間を縮める
  for(const r of roles) await until(r, 'exploreState.finished', 14000);
  const h = await all('const f=exploreState.finished||{}; return f.hunt&&[f.hunt.done,f.hunt.pts,f.hunt.tokens,f.items.some(i=>i.key==="boss_horn_hi"),f.gold]');
  if(args.includes('--chain')) check('連戦の上乗せを全員が受け取る', (await all('const r=exploreState.finished.hunt.run; return !!r&&!r.lost&&r.n===1&&r.pts>0')).every(Boolean));
  check('全員が達成の精算と上位の素材を受け取る', h.every(x=> x && x[0] && x[1] >= 220 && x[2] >= 2 && x[3]), h);
}
try{
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/net_probe.html?scene=explore&players=${PLAYERS}&oneway=${opt('oneway', 75)}&jitter=0.3&loss=${opt('loss', 0)}${END === 'quest' ? '&quest=' + encodeURIComponent(QUEST) : ''}`);
  await page.waitForFunction(()=> window.__exploreReady || window.__probeResult, null, { timeout:120000 });
  const err = await page.evaluate(()=> window.__probeResult && window.__probeResult.error);
  if(err) throw new Error(err + '\n' + await page.evaluate('busErrors.join("\\n")'));
  console.log((await page.evaluate(()=> window.__lobbyText[0])).replace(/\s+/g, ' ').slice(0, 160));

  if(SHOT){
    /* 絵の確認。2人目(ゲスト)の画面を大きくして、仲間と並んだ所・ボス戦・全体地図・仲間が力尽きた所を撮る */
    const [vw, vh] = opt('size', '812x375').split('x').map(Number);
    await page.setViewportSize({ width:vw, height:vh });
    await page.evaluate(([vw, vh])=>{ document.body.style.cssText = 'margin:0;overflow:hidden';
      for(const f of document.querySelectorAll('iframe')) f.style.cssText = f.id === 'guestFrame' ? `position:fixed;left:0;top:0;width:${vw}px;height:${vh}px;border:0;z-index:9` : 'position:fixed;left:0;top:0;width:64px;height:36px;border:0;z-index:1'; }, [vw, vh]);
    await all(`document.getElementById('loginBonusPopup').classList.add('hidden'); document.getElementById('titleScreen').style.display='none'`);
    await all('exploreIntroSkip(); window.dispatchEvent(new Event("resize"))');
    await all(`const q={}; for(const k in EXPLORE_GEAR){ const g=EXPLORE_GEAR[k]; if(!g.root) q[g.slot]=k; } exploreApplyGear(player, q); exploreSyncGearRow && exploreSyncGearRow();`);
    await on('guest', 'render = window.__render');
    const b = await on('host', 'exploreHunters().forEach(h=>{ h.maxHp=h.hp=9999; }); const b=getEntity(exploreState.bosses[0].id); return {id:b.id,x:b.x,y:b.y}');
    const snap = async (n)=>{ await page.screenshot({ path:`/tmp/coop_${SHOT}_${n}.png` }); console.log('shot', n); };
    const put = (dx, dy, gap)=> on('host', `exploreHunters().forEach((h,i)=>{ const q=clearObstaclePoint(${b.x}+${dx}+(i===1?0:-160-i*30), ${b.y}+${dy}+(i-1)*${gap}, 30); h.x=q.x; h.y=q.y; h.z=baseTerrainHeightAt(q.x,q.y); });`);
    await put(1700, 0, 130); await on('guest', 'camState.yaw = Math.PI; camState.pitch = 0.15;'); await page.waitForTimeout(5000);
    await snap('mates');
    await put(700, 0, 220); await until('guest', `getEntity(${b.id}).exPending`, 30000);
    await on('guest', `camState.yaw = angTo(player, getEntity(${b.id}))`); await page.waitForTimeout(1500);
    await snap('boss');
    await on('host', `const h=entities.find(e=>e.netPlayerId==='p_guest2'); killEntity(h, null)`); await page.waitForTimeout(1800);
    await snap('faint');

    if(opt('map', '')) { await on('guest', 'exploreToggleMap()'); await page.waitForTimeout(1500); await snap('map'); }
    await browser.close(); server.close(); process.exit(0);
  }

  // ① 同じ探検を組み立てたか
  check('敵の番号・場所・体力が全員で同じ', same(await all('return entities.filter(e=>e.isExploreWild||e.isExploreBoss).map(e=>[e.id,e.element,Math.round(e.homeX||e.exNestX),e.maxHp])')),
    await on('host', 'return { wild:exploreState.wild.length, boss:exploreState.bosses.length }'));
  check('補給箱が全員で同じ', same(await all('return exploreState.crates.map(c=>[c.id,Math.round(c.x),Math.round(c.y),c.rarity])')), await on('host', 'return exploreState.crates.length'));
  check('人の番号が同じ・敵は小隊に入らない', same(await all('return entities.filter(e=>e.netPlayerId).map(e=>[e.id,e.netPlayerId,e.teamId])')) && await on('host', 'return !entities.some(e=>(e.isExploreWild||e.isExploreBoss)&&e.teamId!=null)'));
  await page.waitForTimeout(3500);
  check('出発の札のあと全員が動ける', (await all('return !player.exploreAsleep')).every(Boolean));

  if(END === 'quest') await questRun(); else {
  // ② 野生: ゲストが技で倒す
  const put = (x, y)=> on('host', `const hs=exploreHunters(); hs.forEach((h,i)=>{ const q=clearObstaclePoint(${x}+i*70,${y},30); h.x=q.x; h.y=q.y; h.z=baseTerrainHeightAt(q.x,q.y); });`);
  const w = await on('host', 'const w=exploreState.wild.find(w=>getEntity(w.id).alive); const e=getEntity(w.id); return {id:e.id,x:e.x,y:e.y}');
  await on('host', `exploreHunters().forEach(h=>{ h.maxHp=h.hp=1e6; })`);
  await put(w.x + 260, w.y);
  await page.waitForTimeout(900);
  const pos = await Promise.all(roles.map(r=> on(r, `const e=getEntity(${w.id}); return [Math.round(e.x),Math.round(e.y),e.exploreAsleep,e.exState]`)));
  check('起きた野生が全員の画面で近い場所にいる', pos.every(p=> Math.hypot(p[0]-pos[0][0], p[1]-pos[0][1]) < 160 && !p[2]), pos);
  // 弱らせたまま保つ(縄張りへ戻る間の回復で倒し損ねないように)。撃つ人のガッツも切らさない
  await on('host', `window.__weak=setInterval(()=>{ const e=getEntity(${w.id}); if(!e.alive){ clearInterval(window.__weak); return; } e.hp=Math.min(e.hp,25); const g=entities.find(e=>e.netPlayerId==='p_guest'); g.guts=g.maxGuts;
    // 木や岩が間に入って当たらない場所から、2秒ごとに別の向きへ立ち直す
    const k=Math.floor(matchTime/2); if(k!==window.__side){ window.__side=k; const q=clearObstaclePoint(e.x+Math.cos(k*2.1)*230, e.y+Math.sin(k*2.1)*230, 30); g.x=q.x; g.y=q.y; g.z=baseTerrainHeightAt(q.x,q.y); } }, 50)`);
  const g0 = gs[0];
  const kills0 = await all('return exploreState.kills'), have = 'exploreState.drops.length + exploreBagCount()';
  const drops0 = await all(`return ${have}`);
  await on(g0, `window.__iv=setInterval(()=>{ const e=getEntity(${w.id}); if(!e||!e.alive){ fireBtnHeld=false; clearInterval(window.__iv); return; } const a=angTo(player,e); camState.yaw=a; camState.pitch=-Math.atan2(e.z-player.z, dist(player,e)); player.facingAngle=a; fireBtnHeld=true; }, 30)`);
  const killed = await until(g0, `!getEntity(${w.id}).alive`, 12000);
  check('ゲストの技で野生が倒れる', killed, killed ? undefined : await all(`const e=getEntity(${w.id}), g=entities.find(e=>e.netPlayerId==='p_guest'); return { st:e.exState, hp:e.hp, d:Math.round(dist(e,g)), dz:Math.round(e.z-g.z), guts:g.guts, cd:g.fireCooldown, tier:g.moveTierSelected, asleep:g.exploreAsleep, el:e.element, face:Math.round((angTo(g,e)-g.facingAngle)*100)/100 }`));
  await page.waitForTimeout(900);
  const drops = await all(`return { kills:exploreState.kills, drops:${have} }`);
  check('倒した数は本人だけに入る', drops[1].kills >= 1 && drops[1].kills === (await on('host', `return entities.find(e=>e.netPlayerId==='p_guest').kills`)) && drops[0].kills === kills0[0], drops);
  check('近くの全員に自分の分の素材が出る', drops.every((d, i)=> d.drops > drops0[i]), [drops0, drops.map(d=> d.drops)]);
  await on('host', `for(const e of entities) if(e.isExploreWild) e.exIgnoreUntil = 1e9`);   // このあとの確認に野生が割り込まないように

  // ③ 補給箱: ゲストが開けると全員で開く
  const ci = await on('host', `return exploreState.crates.findIndex(c=>!c.opened)`);
  await on('host', `const c=exploreState.crates[${ci}], h=exploreHunters().find(h=>h.netPlayerId==='p_guest'); h.x=c.x+40; h.y=c.y; h.z=c.z;`);
  let opened = true;
  for(const r of roles) opened = (await until(r, `exploreState.crates[${ci}].opened`, 9000)) && opened;
  check('ゲストが開けた補給箱が全員の画面で開く', opened);

  // ④ ボス
  const b = await on('host', 'const r=exploreState.bosses[0], b=getEntity(r.id); return {id:b.id,x:b.x,y:b.y,max:b.maxHp}');
  await put(b.x + 420, b.y + 60);
  for(const r of roles) check(`${r}: ボスが戦い始める`, await until(r, `['roar','fight'].includes(getEntity(${b.id}).exState)`, 10000), await on(r, `return getEntity(${b.id}).exState`));
  for(const r of roles) check(`${r}: 大技の予告が出る`, await until(r, `getEntity(${b.id}).exPending`, 15000), await on(r, `const p=getEntity(${b.id}).exPending; return p&&[p.key,p.marks.length]`));
  check('予告の終わりに攻撃の絵が全員に出る', (await Promise.all(roles.map(r=> until(r, `areaEffects.some(a=>a.ownerId===${b.id})`, 15000)))).every(Boolean));
  // 見切り: ゲストが自分の画面を見て、範囲の縁が届く0.08秒前にDASH。通信の遅れがあっても決まるか
  await on('host', `window.__ages=[]; window.__stay=setInterval(()=>{ const h=exploreHunters().find(h=>h.netPlayerId==='p_guest'), b=getEntity(${b.id}); if(dist(h,b)>420||matchTime%4<0.05){ h.x=b.x+300; h.y=b.y; } },50);
    const o=exploreDodgeHit; exploreDodgeHit=function(t,d,s,op){ const r=o.apply(this,arguments); if(op&&op.exLateAt) window.__ages.push([+(op.exLateAt-t.lastDashAt).toFixed(2), r]); return r; }`);
  await on(g0, `window.__dash=0; window.__jv=setInterval(()=>{ for(const ae of areaEffects) if(ae.ownerId===${b.id} && !ae.__t && player.dashCooldown<=0){ const d=Math.hypot(ae.x-player.x,ae.y-player.y), left=(d-player.radius)/ae.fillSpeed-(matchTime-ae.spawnAt); if(left<0.08 && left>-0.03 && d<ae.range){ ae.__t=1; window.__dash++; tryDash(player); } } }, 16)`);
  check('ゲストの見切りが決まり、本人の画面に出る', await until(g0, `exploreState.justs>0 && player.exJustUntil>matchTime`, 30000), { dash:await on(g0, 'return window.__dash'), ages:await on('host', 'return window.__ages') });
  if(opt('dodge', '')){ await page.waitForTimeout(20000); console.log('見切りの内訳', JSON.stringify({ dash:await on(g0, 'return window.__dash'), just:await on(g0, 'return exploreState.justs'), ages:await on('host', 'return window.__ages') })); }
  await on('host', 'clearInterval(window.__stay)'); await on(g0, 'clearInterval(window.__jv)');
  // 狙撃(ゲスト)
  await on('host', `const h=exploreHunters().find(h=>h.netPlayerId==='p_guest'), b=getEntity(${b.id}); h.x=b.x+700; h.y=b.y; `);
  await page.waitForTimeout(700);
  await on('host', `window.__hp0=getEntity(${b.id}).hp; window.__src=[]; const o=applyDamage; applyDamage=function(t,d,s,op){ if(t.id===${b.id}) window.__src.push([s&&s.netPlayerId,Math.round(d),!!(op&&op.weakPoint)]); return o.apply(this,arguments); }`);
  await on(g0, `if(!player.sniper) sniperGive(player,'longbow'); const b=getEntity(${b.id}); const a=angTo(player,b); camState.yaw=a; sniperView.ads=true; sniperView.offYaw=sniperView.offPitch=0; const d=dist(player,b); camState.pitch=-Math.atan2((b.z+exploreBodyHeight(b)*0.5)-sniperEyeZ(player), d); sniperFire(player);`);
  check('ゲストの狙撃がボスに当たる', await until('host', `window.__src.some(s=>s[0]==='p_guest')`, 4000), await on('host', 'return window.__src.slice(0,4)'));
  // 部位破壊・怒り・転倒は、体力を減らして進める
  await on('host', `const b=getEntity(${b.id}); applyDamage(b, b.maxHp*0.62, player, {});`);
  await page.waitForTimeout(1500);
  const st = await Promise.all(roles.map(r=> on(r, `const b=getEntity(${b.id}); return [b.exState,b.exRage,b.exBroken,Math.round(b.hp/b.maxHp*100)]`)));
  check('ボスの状態が全員で同じ', st.every(s=> s[1] === st[0][1] && s[2] === st[0][2] && Math.abs(s[3]-st[0][3]) < 8), st);

  // ⑤ 力尽き(ゲスト)
  const faints = END === 'faint' ? 3 : 1;
  for(let k = 1; k <= faints; k++){
    const who = roles[k % roles.length], pid = 'p_' + who;
    await on('host', `const h=entities.find(e=>e.netPlayerId==='${pid}'); h.exploreInvulnUntil=0; h.exFaintAt=null; killEntity(h, getEntity(${b.id}))`);
    check(`${who} が力尽きた回数が全員に届く(${k}回目)`, (await Promise.all(roles.map(r=> until(r, `exploreState.faints===${k}`, 4000)))).every(Boolean));
    if(k === 3) break;
    check(`${who} がキャンプへ運ばれる`, await until(who, `dist(player, exploreState.spawn)<200 && !player.exploreAsleep`, 9000));
    await page.waitForTimeout(1500);
    const d = await Promise.all(roles.map(r=> on(r, `const e=entities.find(e=>e.netPlayerId==='${pid}'); return Math.round(dist(e, exploreState.spawn))`)));
    check(`${who} の場所が全員の画面でキャンプ`, d.every(x=> x < 260), d);
  }
  if(END === 'return'){
    // ⑥ 討伐
    await put(b.x + 500, b.y + 60);
    await page.waitForTimeout(800);
    await on('host', `const b=getEntity(${b.id}); applyDamage(b, b.maxHp*3, entities.find(e=>e.netPlayerId==='p_guest'), {});`);
    for(const r of roles) check(`${r}: 討伐になり、体が消える`, (await until(r, 'exploreState.bossKills===1', 6000)) && (await until(r, `!getEntity(${b.id}).alive`, 14000)));
    // ⑦ 帰還: 1人だけでは進まず、全員で進む
    await on('host', `const be=exploreState.beacon; player.x=be.x+be.r*0.7; player.y=be.y; exploreHunters().filter(h=>h!==player).forEach(h=>{ const q=clearObstaclePoint(be.x+be.r+900, be.y, 30); h.x=q.x; h.y=q.y; });`);
    await page.waitForTimeout(2500);
    check('1人だけ輪にいても帰還は進まない', (await on('host', 'return exploreState.beaconHold')) === 0);
    await on('host', `const be=exploreState.beacon; exploreHunters().forEach((h,i)=>{ const a=i*2; h.x=be.x+Math.cos(a)*be.r*0.7; h.y=be.y+Math.sin(a)*be.r*0.7; });`);
    check('ゲストの画面でも帰還が進む', await until(g0, 'exploreState.beaconHold>1', 6000));
  }
  }
  if(END === 'hostleft') await on('host', 'doMatchExit()');
  if(END === 'silence') await on('host', 'loop=function(){}');
  const watch = END === 'silence' ? gs : roles;
  for(const r of watch) await until(r, 'game.over && exploreState.finished', END === 'silence' ? 20000 : 12000);
  await page.waitForTimeout(3500);
  const fin = await Promise.all(watch.map(r=> on(r, `const f=exploreState.finished||{}; return [f.reason,f.full,!document.getElementById('exploreResultOverlay').classList.contains('hidden'),netState.roomId,netState.mode]`)));
  const want = { quest:'quest', return:'return', faint:'faint', hostleft:'hostleft', silence:'hostleft' }[END];
  check('全員が報酬画面まで進み、部屋から抜けている', fin.every((f, i)=> (f[0] === want || (END === 'hostleft' && i === 0 && f[0] === 'abandon')) && f[2] && f[3] === null && f[4] === 'solo'), fin);
  if(watch.length === roles.length){
    await on(gs[0], `exploreExit()`);
    check('ロビーへ戻ると探検の選択のまま', await on(gs[0], `return !game.explore && lobbyMode==='explore' && !document.getElementById('startScreen').classList.contains('hidden')`));
  }
  const errs = await page.evaluate('busErrors.slice()');
  check('エラーが出ていない', errs.length === 0, errs.slice(0, 4));
}catch(e){ bad++; console.log('✗ 途中で止まりました: ' + (e && e.stack || e)); console.log(await page.evaluate('busErrors.slice(0, 5).join("\\n")').catch(()=> '')); }
await browser.close(); server.close();
console.log(bad ? `失敗 ${bad} 件` : 'すべて通りました');
process.exit(bad ? 1 : 0);
