/* 演出(召喚・決着・ガチャ)を、決めた秒数で止めて撮る(開発用。ゲームには読み込まない)
     node tools/cine_shot.mjs --out <dir> [--scene summon,win,lose,gacha] [--t 0.4,1.1,…] [--skin phoenix_ssr] [--el suezo] [--map real|flat] [--port]
   本物の試合・本物の画面を開いてからループを止め、演出の時計だけを進めて render() を呼ぶ。 */
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2), opt = (n, d)=>{ const i = argv.indexOf('--'+n); return i >= 0 ? argv[i+1] : d; };
const OUT = path.resolve(opt('out', '/tmp/cine')), PORT = argv.includes('--port'), EL = opt('el', 'suezo'), SKIN = opt('skin', ''), REAL = opt('map', 'real') === 'real';
const T = { summon:[.35, .9, 1.3, 1.6, 2.3, 3.0, 3.9, 4.6], win:[.3, .8, 1.6, 2.7], lose:[.4, 1.2, 2.6], gacha:[.4, 1.2, 2.1, 2.7, 3.2, 4.4] };
let chromium; try{ ({ chromium } = await import('playwright')); }catch{ ({ chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright')); }
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg' };
const srv = http.createServer((q, r)=>{ const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if(f.endsWith('sw.js') || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type':MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(r=> srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(OUT, { recursive:true });
const b = await chromium.launch({ args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const [w, h] = PORT ? [390, 844] : [844, 390];
for(const sc of opt('scene', 'summon').split(',')){
  const p = await b.newPage({ viewport:{ width:w, height:h }, screen:{ width:w, height:h } });
  p.on('pageerror', e=> console.log(`[${sc}] JSエラー`, e.message)); p.on('console', m=>{ if(/THREE|描画|演出/.test(m.text())) console.log(m.text().slice(0, 400)); });
  await p.addInitScript(()=>{ const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f=> window.__hold ? 0 : raf(f); localStorage.setItem('aramon_tutorial_v1', JSON.stringify({ state:'done' })); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForFunction(()=> window.__aramonMon3D && window.__aramonCine && !document.getElementById('titleTapStart').classList.contains('hidden'), null, { timeout:60000 }).catch(()=>{});
  await p.evaluate(()=> document.getElementById('titleScreen').click()); await p.waitForTimeout(900); await p.evaluate(()=>{ showLoginBonusPopup = ()=>{}; document.querySelectorAll('.mastermon-confirm-overlay:not(.hidden)').forEach(o=> o.classList.add('hidden')); });
  if(sc === 'gacha'){ await p.evaluate(()=>{ window.__aramonCine.warm(); openGachaScreen(); }); await p.waitForTimeout(1200); await p.evaluate(()=>{ window.__hold = true; setGachaIdleUiVisible(false); }); }
  else {
    await p.evaluate(({ EL, SKIN, REAL })=>{ if(SKIN){ const s = loadSkins(); s.owned[SKIN] = true; (s.equipped = s.equipped || {})[skinMeta(SKIN).element] = SKIN; saveSkins(s); EL = skinMeta(SKIN).element; }
      setRealMapMode(REAL); game.selectedElement = EL; startGame(); window.__aramonCine.warm(); const M = window.__aramonMon3D; introState.timer = 4.9; const u = updateSummonIntro; updateSummonIntro = ()=>{ updateCamera(0); }; }, { EL, SKIN, REAL });
    await p.waitForFunction(()=> window.__aramonMon3D.stats().live > 0, null, { timeout:60000 }).catch(()=> console.log('モデルが出ない')); await p.waitForTimeout(2500);
    await p.evaluate((lose)=>{ if(lose) loop = ()=>{}; else window.__hold = true; }, sc === 'lose');
    if(sc !== 'summon') await p.evaluate((win)=>{ introState.active = false; render(); if(!win){ player.alive = false; render(); } const pt = window.setTimeout; showResult(win, win ? 1 : 12); clearTimeout(matchFinishTimer); }, sc === 'win');
  }
  for(const t of (opt('t') ? opt('t').split(',').map(Number) : T[sc])){
    await p.evaluate(({ sc, t })=>{
      if(sc === 'summon'){ introState.timer = introState.duration - t; for(let i=0;i<3;i++) render(); }
      else if(sc === 'gacha') { const N = Number(new URLSearchParams(location.hash.slice(1)).get('n')) || 10; gachaAnim.count = N; gachaAnim.results = ['N','R','N','SR','N','R','N','SSR','N','SR'].slice(-N).map(r=>({ rarity:r })); gachaAnim.onReveal = null;
        const { w, h } = gachaCanvasSize(), now = performance.now(), D = window.__aramonCine.gachaSpin; if(t < D){ gachaAnim.phase = 'spin'; gachaAnim.t0 = now - t*1000; } else { buildGachaOrbs(w, h, w/2, h*0.46, Math.min(w, h)*0.20); gachaAnim.phase = 'rain'; gachaAnim.t0 = now - (t - D)*1000; } gachaAnimFrame(now); }
      else { const now = window.__t0 || (window.__t0 = performance.now()); if(sc === 'win') performance.now = ()=> now; matchFinishFreezeUntil = now + MATCH_FINISH_ANIM_MS - t*1000; for(const a of document.getAnimations()){ try{ a.pause(); a.currentTime = t*1000; }catch{} } if(sc === 'win') for(let i=0;i<3;i++) render(); }
    }, { sc, t });
    await p.waitForTimeout(sc === 'lose' ? 1400 : 60);
    await p.screenshot({ path:path.join(OUT, `${sc}_${t.toFixed(2)}.png`), timeout:120000 });
  }
  await p.close();
}
await b.close(); srv.close();
