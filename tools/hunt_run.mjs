/* 依頼の大型と、本物のゲームループの中で戦わせて撮る開発用ツール(時計だけこちらで進める。更新と描画はゲーム自身のループ)。
     node tools/hunt_run.mjs --quest n9a --boss uneb --moves burrow,sweep --at .2,.7,1.05 --out /tmp/a.jpg [--crystal] [--dist 700] [--port]
   --at は予告の長さを1とした時刻(1を過ぎると放ったあと)。--dist はボスの体の縁からの距離。エラーが出たら終わりに表示する */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), { chromium } = createRequire(import.meta.url)('playwright');
const A = process.argv, opt = (n, d)=>{ const i = A.indexOf('--' + n); return i < 0 ? d : A[i + 1]; }, has = (n)=> A.includes('--' + n);
const TYPE = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.glb':'model/gltf-binary', '.woff2':'font/woff2', '.mp3':'audio/mpeg' };
const srv = http.createServer((q, r)=>{ const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if(!p.startsWith(ROOT) || p.endsWith('sw.js') || !fs.existsSync(p) || fs.statSync(p).isDirectory()){ r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type':TYPE[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
await new Promise(r=> srv.listen(0, r));
const br = await chromium.launch({ args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const W = 844, H = 390, page = await br.newPage({ viewport: has('port') ? { width:H, height:W } : { width:W, height:H } }), errs = [];
page.setDefaultTimeout(180000); page.on('pageerror', e=> errs.push(String(e))); page.on('response', r=>{ if(r.status() === 404 && !/sw\.js|favicon/.test(r.url())) errs.push('404 ' + new URL(r.url()).pathname); });
await page.addInitScript(()=>{ try{ localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' })); }catch(e){} });
await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
await page.waitForFunction(()=> typeof exploreStart === 'function' && !!window.__aramonReal3D && !!window.__aramonMon3D && !document.getElementById('titleTapStart').classList.contains('hidden'));
await page.evaluate(()=> document.getElementById('titleScreen').click()); await page.waitForTimeout(700);
await page.evaluate(([q, el])=>{ document.querySelectorAll('.overlay:not(.hidden)').forEach(o=> o.id !== 'lobbyScreen' && o.classList.add('hidden')); for(const k of ['playSe', 'bgmSetTrack', 'bgmUpdateBattleIntensity']) if(typeof window[k] === 'function') window[k] = ()=>{};
  document.getElementById('loginBonusPopup').remove();
  // ここから時計はこちらのもの。ゲームのループは requestAnimationFrame に載ったまま
  let T = performance.now(); const Q = []; performance.now = ()=> T; window.requestAnimationFrame = (f)=> Q.push(f); window.__step = (ms)=>{ T += ms; const L = Q.splice(0); for(const f of L) f(T); return L.length; };
  game.selectedElement = el; game.selectedMastermonKey = null; exploreHuntPick = q; exploreStart(); if(typeof exploreIntroSkip === 'function') exploreIntroSkip(); if(typeof exploreMapBakeFinish === 'function') exploreMapBakeFinish();
}, [opt('quest', 'n9a'), opt('element', 'fire')]);
// 止めた requestAnimationFrame を待たずに、最初の1コマが載るまで少し回す
const frames = (n, ms = 33)=> page.evaluate(([n, ms])=>{ let c = 0; for(let i=0;i<n;i++) c += __step(ms); return c; }, [n, ms]);
const got = await page.evaluate(()=> ({ bosses:exploreState.bosses.map(b=> b.bossId), loop:!!game.explore })); console.log(JSON.stringify(got));
if(!await frames(1)) await page.evaluate(()=>{ if(typeof loop === 'function') loop(performance.now()); });
const id = opt('boss', got.bosses[0]), shots = [], at = opt('at', '.25,.8,1.06').split(',').map(Number);
await page.waitForFunction((id)=> window.__aramonMon3D.ready(EXPLORE_BOSSES.find(d=> d.id === id).skinId) && window.__aramonMon3D.ready(player.element), id);
for(const key of opt('moves', 'sweep').split(',')){
  await page.evaluate(([id, key, dist, cry])=>{ const B = getEntity(exploreState.bosses.find(r=> r.bossId === id).id), a = Math.atan2(exploreState.camp.y - B.y, exploreState.camp.x - B.x); window.__B = B;
    const p = clearObstaclePoint(B.x + Math.cos(a)*(B.radius + dist), B.y + Math.sin(a)*(B.radius + dist), 60); player.x = p.x; player.y = p.y; player.hp = player.maxHp; player.invulnUntil = matchTime + 99; camState.yaw = Math.atan2(B.y - p.y, B.x - p.x); camState.pitch = .16;
    if(cry) B.exVariant = 'crystal'; for(const r of exploreState.wild){ const e = getEntity(r.id); if(e){ e.exploreAsleep = true; } } exploreBossEngaged(B); B.exState = 'fight'; B.exPending = B.exCharge = B.exDive = B.exChain = null; B.exploreAsleep = false; B.facingAngle = camState.yaw + Math.PI; B.exNextAttackAt = matchTime + 99; exploreState.cine = null; exploreState.banners.length = 0; }, [id, key, +opt('dist', 520), has('crystal')]);
  await frames(8);
  const d = await page.evaluate((key)=>{ const B = __B; exploreState.cine = null; exploreBossBeginAttack(B, exploreBossDef(B), player, key); const p = B.exPending; return p ? { s:p.startAt, f:p.fireAt } : null; }, key);
  if(!d){ errs.push(key + ': 技が始まらない'); continue; }
  for(const k of at){ await page.evaluate((t)=>{ let n = 0; while(matchTime < t && n++ < 240) __step(33); }, d.s + (d.f - d.s)*k); shots.push(await page.screenshot({ type:'jpeg', quality:88 })); }
}
if(has('bench')){ await frames(12); const ms = await page.evaluate(()=>{ const t0 = Date.now(); for(let i=0;i<40;i++) __step(33); return (Date.now() - t0)/40; }); console.log('1コマ', ms.toFixed(1), 'ms(ソフトウェア描画)'); }
const sheet = await br.newPage(), w = has('port') ? H : W, h = has('port') ? W : H; await sheet.setViewportSize({ width:Math.round(w*.62)*at.length, height:Math.round(h*.62)*Math.ceil(shots.length/at.length) });
await sheet.setContent(`<body style="margin:0;font-size:0">${shots.map(b=> `<img style="width:${100/at.length}%" src="data:image/jpeg;base64,${b.toString('base64')}">`).join('')}`); await sheet.waitForTimeout(300);
fs.writeFileSync(opt('out', '/tmp/hunt.jpg'), await sheet.screenshot({ type:'jpeg', quality:88 })); console.log(errs.length ? 'エラー\n' + [...new Set(errs)].join('\n') : 'エラーなし', opt('out', '/tmp/hunt.jpg')); await br.close(); srv.close();
