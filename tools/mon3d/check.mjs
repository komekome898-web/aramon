/* 3Dモンスターの検査(開発用)。

   node tools/mon3d/check.mjs fire          動きのコマを並べた画像 shots/mon3d_fire.jpg を作る
   node tools/mon3d/check.mjs --match 12    全員を3Dのモンスターにした試合を、本物のループのまま12秒回して
                                            エラー・立体で描けた数・1コマの計算時間を出す
   node tools/mon3d/check.mjs fire --close  立ち姿を4方向から大きく見る
   --y 1.55 --d 2.4 --deg -20,20 を足すと顔だけ寄って見る
   --boss --acts calm,rage,low,roar,windup,stagger,dying   ボスとしての姿勢と光(mon3d_boss.js)。技の id(sweep,roll…)も書け、--t で見る時刻を選ぶ。--crystal を足すと強化個体(結晶)
   --match 5 --bench --only fire,aqua       同じ場面で全員をその子にして、描く時間(ms)を比べる
   --match 12 --swap fire=jelly,ark=vitra_ssr --only fire,ark   登録前のモデルを、登録済みの子の代わりに試合へ出す(--act sp で撮る直前に技の動き)
   --acts shot,sp,melee   その技の動きを時間順に大きく並べる(--deg で向き、--d で距離)
   --faces rest,shot,hurt,joy   その動作の表情を並べる(--close --y --d と使う)
   --map wild_real / --shot <画像> / --skin fire:blue / --only rock,hum も使える。SSRスキンも --only kintsugi_ssr のように指定できる                                    */
import fs from 'fs'; import path from 'path';
import { createRequire } from 'module'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let pw = null; for(const base of [import.meta.url, '/opt/node22/lib/node_modules/', '/usr/lib/node_modules/', '/usr/local/lib/node_modules/']){ try { pw = createRequire(base)('playwright'); break; } catch {} }
if(!pw){ console.error('playwrightが見つかりません(npm i -g playwright)。'); process.exit(1); }
const A = process.argv.slice(2), opt = (n, d)=>{ const i = A.indexOf('--'+n); return i < 0 ? d : A[i+1]; };
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.glb':'model/gltf-binary' };
const SWAP = Object.fromEntries((opt('swap') || '').split(',').filter(Boolean).map(v=> v.split('=')));      // まだ登録していないモデルを、登録済みのモンスターの代わりに出す
// サーバーは立てず、ブラウザの読み込みをそのままファイルで返す(通信を禁じた場所でも動く)
const url = 'http://aramon.local';
const serve = (pg)=> pg.route(`${url}/**`, (r)=>{
  const f = path.resolve(ROOT, (decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\/+/, '') || 'index.html').replace(/^models\/(\w+)\.glb$/, (a, m)=> `models/${SWAP[m] || m}.glb`));
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status:404 });
  return r.fulfill({ status:200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
});
const EXEC = process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium';
const br = await pw.chromium.launch({ executablePath: fs.existsSync(EXEC) ? EXEC : undefined, args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await br.newContext({ viewport:{ width:844, height:390 }, serviceWorkers:'block' }), pg = await ctx.newPage(), errs = [];
await serve(pg);
pg.on('pageerror', e=> errs.push('PAGEERR ' + e.message)); pg.on('console', m=>{ if(m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text().slice(0, 300)); });
for(const h of ['fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com']) await pg.route(`**://${h}/**`, r=> r.abort());
let bad = false;
if(opt('match')){
  await pg.goto(`${url}/index.html?harness=1`, { waitUntil:'domcontentloaded' });
  await pg.waitForFunction(()=> window.__aramonMon3D && typeof startGame === 'function', null, { timeout:30000 });
  const els = opt('only') ? opt('only').split(',') : JSON.parse(await pg.evaluate(async ()=> JSON.stringify(Object.keys((await import('./mon3d.js')).MODELS))));
  await pg.evaluate((els)=> els.forEach(e=> __aramonMon3D.preload(e)), els);
  await pg.waitForFunction((els)=> els.every(e=> __aramonMon3D.ready(e)), els, { timeout:30000 });
  await pg.evaluate(({ els, map, skin })=>{
    const who = (n)=>{ const s = SSR_SKINS[n]; return s ? [s.element, n] : [n, null]; };      // SSRスキンは [元のモンスター, スキンid]
    const me = who(els[0]); game.selectedElement = me[0]; if(me[1]) setEquippedSkin(me[0], me[1]); if(skin) setEquippedSkin(skin.split(':')[0], skin);
    game.selectedMap = map.replace(/_real$/, ''); game.realMapMode = /_real$/.test(map);
    startGame({}); if(typeof endSummonIntro === 'function') endSummonIntro(); introState.active = false;
    for(const id of ['titleScreen', 'startScreen']){ const e = document.getElementById(id); if(e) e.style.display = 'none'; }
    // 全員を3Dのモンスターにして、画面に入る近さへ集める(実際より厳しい条件)
    entities.forEach((e, i)=>{ if(e.isPlayer) return; [e.element, e.skinId] = who(els[i % els.length]); const a = player.facingAngle + (i % 9 - 4)*.13, d = 160 + (i*37 % 560); e.x = player.x + Math.cos(a)*d; e.y = player.y + Math.sin(a)*d; });
    player.hp = player.maxHp = 1e6;
    const f = __aramonMon3D.frame; window.__m = { ms:[], tiles:[], tris:[] };
    __aramonMon3D.frame = (l, v)=>{ const t = performance.now(); f(l, v); __m.ms.push(performance.now() - t); const q = __aramonMon3D.stats(); __m.tiles.push(q.tiles); };
  }, { els, map: opt('map', 'wild_real'), skin: opt('skin', '') });
  await pg.waitForTimeout(1500); if(opt('act')) await pg.evaluate((a)=> entities.forEach(e=> __aramonMon3D.act(e, a)), opt('act')); if(opt('act')) await pg.waitForTimeout(600);
  if(opt('shot')) await pg.screenshot({ path: opt('shot'), type:'jpeg', quality:88 });
  if(A.includes('--bench')){      // 同じ画面・同じ並びのまま全員をその子に入れ替えて、描く時間を順番に何周も比べる(計算機の混み具合に左右されにくい)
    const r = await pg.evaluate(async (els)=>{
      const real = __aramonMon3D.frame; let L, V; __aramonMon3D.frame = (l, v)=>{ L = l; V = v; real(l, v); }; while(!L) await new Promise(q=> setTimeout(q, 50));
      const raf = window.requestAnimationFrame; window.requestAnimationFrame = ()=> 0; await new Promise(q=> setTimeout(q, 300));
      const T = {}, px = new OffscreenCanvas(1, 1).getContext('2d'), n = L.length; const one = ()=>{ const t = performance.now(); real(L, V); px.drawImage(__aramonMon3D.sheet(), 0, 0); px.getImageData(0, 0, 1, 1); return performance.now() - t; };
      for(let k = 0; k < 4; k++) for(const e of els){ const w = SSR_SKINS[e]; for(const q of L) [q.e.element, q.e.skinId] = w ? [w.element, e] : [e, null]; for(let i = 0; i < 3; i++) one(); for(let i = 0; i < 8; i++) (T[e] = T[e] || []).push(one()); }
      window.requestAnimationFrame = raf; return { 体:n, ...Object.fromEntries(Object.entries(T).map(([e, a])=> [e, +a.sort((x, y)=> x - y)[a.length >> 1].toFixed(1)])) };
    }, els);
    console.log(JSON.stringify(r)); await br.close(); process.exit(0);
  }
  await pg.waitForTimeout(+opt('match')*1000 - 1500);
  await pg.waitForFunction(()=> __m.ms.length > 12, null, { timeout:120000 });   // 計算機が混んでいても、決まったコマ数は必ず描かせる
  const m = await pg.evaluate(()=>{ const a = __m.ms.slice(5).sort((x, y)=> x - y); return { コマ:a.length, 中央値ms:+a[a.length >> 1].toFixed(1), 最大同時:Math.max(...__m.tiles), 最後:__aramonMon3D.stats() }; });
  console.log(JSON.stringify(m)); bad = !m.最大同時 || m.最後.failed;
} else {
  const n = A[0] || 'fire', close = A.includes('--close');
  const rows = opt('cycle') ? opt('deg', '0').split(',').map(d=> [null, 0, [0, .125, .25, .375, .5, .625, .75, .875], 7, 0, +d]) : opt('acts') ? opt('acts').split(',').map(a=> [a, a === 'sp' ? 1.2 : 0, opt('t') ? opt('t').split(',').map(Number) : [.08, .16, .26, .34, .46, .58, .8], 0, 0, +opt('deg', -60)]) : opt('faces') ? opt('faces').split(',').map(a=> [a === 'rest' ? null : a, 0, [.1], 0, 0, +opt('deg', 0)]) : close ? (opt('deg') ? opt('deg').split(',').map(Number) : [-25, 30, 90, 180]).map(a=> [null, 0, [.1], 0, 0, a]) : [[null, 0, [0, .1, .2, .3, .4], 7, 0, -80], [null, 0, [0, .7, 1.4, 2.1, 2.8], 0, 0, -30], ['shot', 0, [.04, .1, .18, .3, .45], 0, 0, -60],
    ['sp', 1.2, [.1, .3, .6, .9, 1.1], 0, 0, -30], ['hurt', 0, [.03, .06, .12, .2, .3], 0, 0, -60], ['roar', 0, [.3, .7, 1, 1.4, 1.9], 0, 0, -30]];
  await pg.goto(`${url}/tools/mon3d/viewer.html?m=${n}&lod=${opt('lod', 0)}${close ? (opt('faces') ? '&faces=1' : '') + '&one=1&w=' + opt('w', 560) + '&y=' + opt('y', 1.08) + '&d=' + opt('d', 7) : opt('acts') || opt('cycle') ? '&w=' + opt('w', 380) + '&y=' + opt('y', 1) + '&d=' + opt('d', 9) : ''}&el=${opt('el', .2)}${A.includes('--bare') ? '&bare=1' : ''}${A.includes('--boss') ? '&boss=1' + (A.includes('--crystal') ? '&cry=1' : '') : ''}${opt('cycle') ? '&cycle=1' : ''}&sheet=${encodeURIComponent(JSON.stringify(rows))}`);
  await pg.waitForFunction(()=> document.title === 'ok', null, { timeout:40000 });
  const out = path.resolve(opt('shot', path.join(ROOT, `shots/mon3d_${n}.jpg`))); fs.mkdirSync(path.dirname(out), { recursive:true });
  fs.writeFileSync(out, Buffer.from((await pg.evaluate((t)=> document.getElementById('c').toDataURL(t, .9), /png$/.test(out) ? 'image/png' : 'image/jpeg')).split(',')[1], 'base64')); console.log(out);
}
await br.close();
if(errs.length) console.log('エラー:\n  ' + [...new Set(errs)].join('\n  '));
process.exit(errs.length || bad ? 1 : 0);
